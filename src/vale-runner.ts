import { execFile } from "child_process";
import * as fs from "fs/promises";
import * as fsSync from "fs";
import * as path from "path";
import {
  ValeRawOutput,
  NormalizedValeIssue,
  ValeSummary,
  CheckFileResult,
  CheckOptions,
  ValeSeverity,
  RuleInfo,
  ExplainRuleResult,
  ListRulesResult,
  ValeSetupInfo,
} from "./types.js";
import { assertPathAllowed, configuredConfigPath, PathNotAllowedError } from "./config.js";

// Limits so a huge input or a hung Vale process can't wedge the server
const VALE_TIMEOUT_MS = 60_000; // override with the VALE_TIMEOUT_MS env var
const VALE_SYNC_TIMEOUT_MS = 300_000; // sync downloads packages
const VALE_MAX_BUFFER = 10 * 1024 * 1024;
export const MAX_TEXT_BYTES = 1024 * 1024;

/**
 * Vale writes config/runtime errors to stderr as a JSON object; turn it into
 * "Code: Text". Anything else is returned unchanged.
 */
function describeStderr(stderr: string): string {
  try {
    parseValeOutput(stderr);
  } catch (error) {
    if (error instanceof ValeReportedError) return error.message;
  }
  return stderr;
}

/**
 * Runs Vale without a shell (arguments are never interpreted by a shell, so
 * user-supplied paths can't inject commands). Vale exits non-zero when it
 * finds issues but still prints JSON, so output is returned whenever there
 * is any, unless the process was killed (timeout / buffer overflow).
 */
function runVale(
  args: string[],
  options: { cwd?: string; input?: string; timeout?: number; requireStdout?: boolean } = {}
): Promise<{ stdout: string; stderr: string }> {
  // Vale reads VALE_CONFIG_PATH itself, and an empty or wrong value makes it silently report
  // nothing. So hide it from Vale and pass a set value as --config, which fails loudly.
  // A per-call --config wins; with neither, Vale does its own .vale.ini search.
  const { VALE_CONFIG_PATH: _, ...env } = process.env;
  const configured = configuredConfigPath();
  if (configured && args[0] !== "--version" && !args.some((a) => a.startsWith("--config="))) {
    args = [`--config=${configured}`, ...args];
  }
  return new Promise((resolve, reject) => {
    const child = execFile(
      "vale",
      args,
      {
        cwd: options.cwd,
        env,
        encoding: "utf-8",
        timeout: options.timeout ?? (Number(process.env.VALE_TIMEOUT_MS) || VALE_TIMEOUT_MS),
        maxBuffer: VALE_MAX_BUFFER,
      },
      (error, stdout, stderr) => {
        // Node doesn't set `killed` when maxBuffer is exceeded, and the truncated stdout would
        // otherwise be parsed as if it were complete
        const overflow = (error as NodeJS.ErrnoException | null)?.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER";
        if (error && (overflow || error.killed || (options.requireStdout !== false && !stdout))) {
          const detail =
            overflow
              ? `Vale produced more than ${VALE_MAX_BUFFER / 1024 / 1024} MB of output. Check a smaller path, or set min_severity to report fewer issues.`
              : error.killed
                ? `Vale timed out after ${options.timeout ?? (Number(process.env.VALE_TIMEOUT_MS) || VALE_TIMEOUT_MS)} ms`
                : describeStderr(stderr) || error.message;
          reject(new Error(`Vale execution failed: ${detail}`));
        } else if (error && options.requireStdout === false) {
          reject(new Error(stderr || error.message));
        } else {
          resolve({ stdout, stderr });
        }
      }
    );
    if (options.input !== undefined) {
      child.stdin?.end(options.input);
    }
  });
}

// Only a successful check is cached: if Vale is installed after the server
// starts, the next call should notice.
let cachedValeVersion: string | undefined;

/**
 * Checks if Vale is installed and accessible
 */
export async function checkValeInstalled(): Promise<{
  installed: boolean;
  version?: string;
  error?: string;
}> {
  if (cachedValeVersion) return { installed: true, version: cachedValeVersion };

  try {
    const { stdout } = await runVale(["--version"]);
    cachedValeVersion = stdout.trim();
    return { installed: true, version: cachedValeVersion };
  } catch (error) {
    return {
      installed: false,
      error:
        error instanceof Error
          ? error.message
          : "Vale not found in PATH. To install Vale, go to https://vale.sh/docs/vale-cli/installation/",
    };
  }
}

/**
 * Runs vale sync to download styles and packages
 */
export async function syncValeStyles(configPath?: string): Promise<{
  success: boolean;
  message: string;
  output?: string;
  error?: string;
}> {
  try {
    const args = ["sync"];
    let workingDir = process.cwd();

    // If config path provided, use its directory as working dir
    if (configPath) {
      configPath = path.resolve(configPath); // Vale runs from another cwd, so it must be absolute
      try {
        await assertPathAllowed(configPath);
        await fs.access(configPath, fsSync.constants.R_OK);
        workingDir = path.dirname(path.resolve(configPath));
        args.push(`--config=${configPath}`);
      } catch (error) {
        if (error instanceof PathNotAllowedError) throw error;
        // Config path doesn't exist or isn't readable, use default
        console.error(`Warning: Config path ${configPath} is not accessible`);
      }
    }

    // runVale adds --config for VALE_CONFIG_PATH; run beside that file so relative Packages resolve
    const configured = configuredConfigPath();
    if (args.length === 1 && configured && fsSync.existsSync(configured)) {
      workingDir = path.dirname(configured);
    }

    console.error(`Running: vale ${args.join(" ")}`);
    console.error(`Working directory: ${workingDir}`);

    const { stdout, stderr } = await runVale(args, {
      cwd: workingDir,
      timeout: VALE_SYNC_TIMEOUT_MS,
      requireStdout: false,
    });

    const output = stdout + (stderr ? `\n${stderr}` : "");
    
    return {
      success: true,
      message: "Vale styles synchronized successfully",
      output: output.trim(),
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : "Unknown error";
    return {
      success: false,
      message: "Failed to sync Vale styles",
      error: errorMsg,
    };
  }
}

class ValeReportedError extends Error {}

/**
 * Vale 3+ is required; versionOutput is e.g. "vale version 3.27.0".
 * Unparseable output is given the benefit of the doubt.
 */
export function isSupportedValeVersion(versionOutput?: string): boolean {
  const major = versionOutput?.match(/(\d+)\.\d+/)?.[1];
  return major === undefined || Number(major) >= 3;
}

/**
 * Parses Vale's JSON output and handles errors
 */
function parseValeOutput(output: string): ValeRawOutput {
  try {
    const cleanedOutput = output.trim();
    if (!cleanedOutput) {
      return {};
    }
    const parsed = JSON.parse(cleanedOutput);
    // Vale reports runtime/config problems as a single JSON error object on
    // stdout (exit 2) rather than the usual {file: [issues]} map
    if (typeof parsed?.Code === "string" && typeof parsed?.Text === "string") {
      throw new ValeReportedError(`${parsed.Code}: ${parsed.Text}`);
    }
    return parsed as ValeRawOutput;
  } catch (error) {
    if (error instanceof ValeReportedError) throw error;
    throw new Error(
      `Failed to parse Vale JSON output: ${
        error instanceof Error ? error.message : "Unknown error"
      }`
    );
  }
}

/**
 * Normalizes Vale issues to a more user-friendly format
 */
function normalizeIssues(issues: ValeRawOutput, includeFile = false): NormalizedValeIssue[] {
  const normalized: NormalizedValeIssue[] = [];

  for (const filePath in issues) {
    const fileIssues = issues[filePath];
    for (const issue of fileIssues) {
      normalized.push({
        line: issue.Line,
        span: issue.Span,
        check: issue.Check,
        message: issue.Message,
        severity: issue.Severity,
        link: issue.Link,
        match: issue.Match,
        // Vale emits an empty Action object for rules without a fix
        action: issue.Action?.Name
          ? { name: issue.Action.Name, params: issue.Action.Params ?? [] }
          : undefined,
        file: includeFile ? filePath : undefined,
      });
    }
  }

  return normalized;
}

/**
 * Summary statistics for Vale results
 */
function generateSummary(issues: NormalizedValeIssue[]): ValeSummary {
  const summary: ValeSummary = {
    total: issues.length,
    errors: 0,
    warnings: 0,
    suggestions: 0,
  };

  for (const issue of issues) {
    switch (issue.severity) {
      case "error":
        summary.errors++;
        break;
      case "warning":
        summary.warnings++;
        break;
      case "suggestion":
        summary.suggestions++;
        break;
    }
  }

  return summary;
}

/**
 * Formats Vale results as human-readable markdown with structured data
 */
function formatValeResults(
  issues: NormalizedValeIssue[],
  summary: ValeSummary,
  context?: string,
  truncated = false
): string {
  if (issues.length === 0) {
    return `✅ **No style issues found!**\n\nThe text looks good according to Vale style rules.`;
  }

  const severityEmoji = {
    error: "🔴",
    warning: "🟡",
    suggestion: "💡"
  };

  let output = `## Vale linting results\n\n`;
  
  if (context) {
    output += `**Context:** ${context}\n\n`;
  }

  output += `**Summary:** ${summary.total} issue${summary.total !== 1 ? 's' : ''} found`;
  const parts = [];
  if (summary.errors > 0) parts.push(`${summary.errors} error${summary.errors !== 1 ? 's' : ''}`);
  if (summary.warnings > 0) parts.push(`${summary.warnings} warning${summary.warnings !== 1 ? 's' : ''}`);
  if (summary.suggestions > 0) parts.push(`${summary.suggestions} suggestion${summary.suggestions !== 1 ? 's' : ''}`);
  if (parts.length > 0) {
    output += ` (${parts.join(', ')})`;
  }
  output += '\n\n';

  output += `### Issues\n\n`;

  // Group by severity
  const grouped = {
    error: issues.filter(i => i.severity === 'error'),
    warning: issues.filter(i => i.severity === 'warning'),
    suggestion: issues.filter(i => i.severity === 'suggestion')
  };

  for (const [severity, severityIssues] of Object.entries(grouped)) {
    if (severityIssues.length === 0) continue;

    for (const issue of severityIssues) {
      const emoji = severityEmoji[severity as keyof typeof severityEmoji];
      const where = issue.file ? `${issue.file}:${issue.line}` : `Line ${issue.line}`;
      output += `${emoji} **${where}** (${severity.toUpperCase()}): ${issue.message}\n`;
      if (issue.match) {
        output += `   ↳ Found: "${issue.match}"\n`;
      }
      output += `   ↳ Rule: \`${issue.check}\`\n`;
      if (issue.action) {
        output += `   ↳ Suggested fix: ${issue.action.name}${
          issue.action.params.length ? ` (${issue.action.params.map((p) => `"${p}"`).join(", ")})` : ""
        }\n`;
      }
      if (issue.link) {
        output += `   ↳ [More info](${issue.link})\n`;
      }
      output += '\n';
    }
  }

  if (truncated) {
    output += `_Showing the first ${issues.length} of ${summary.total} issues._\n`;
  }

  return output;
}

/** Lets Vale itself drop low-severity issues, so big runs print less */
function minAlertArgs(options: CheckOptions): string[] {
  return options.minSeverity ? [`--minAlertLevel=${options.minSeverity}`] : [];
}

const SEVERITY_RANK: Record<ValeSeverity, number> = { suggestion: 0, warning: 1, error: 2 };

/**
 * Normalizes, filters and formats Vale's parsed output into a result
 */
function buildResult(
  rawOutput: ValeRawOutput,
  file: string,
  context: string,
  options: CheckOptions = {},
  includeFile = false
): CheckFileResult {
  let issues = normalizeIssues(rawOutput, includeFile);
  if (options.minSeverity) {
    const min = SEVERITY_RANK[options.minSeverity];
    issues = issues.filter((i) => SEVERITY_RANK[i.severity] >= min);
  }
  const summary = generateSummary(issues);
  const truncated = options.maxIssues !== undefined && issues.length > options.maxIssues;
  if (truncated) issues = issues.slice(0, options.maxIssues);

  return {
    formatted: formatValeResults(issues, summary, context, truncated),
    file,
    issues,
    summary,
    truncated,
  };
}

/**
 * Runs Vale on a file at a specific path
 */
export async function checkFile(
  filePath: string,
  configPath?: string,
  options: CheckOptions = {}
): Promise<CheckFileResult> {
  // Resolve to absolute path (also stops a leading "-" being read as a flag)
  const absolutePath = path.resolve(process.cwd(), filePath);
  await assertPathAllowed(absolutePath);
  if (configPath) {
    configPath = path.resolve(configPath); // Vale runs from the file's dir, not ours
    await assertPathAllowed(configPath);
  }

  // Verify file exists and is readable
  try {
    await fs.access(absolutePath, fsSync.constants.R_OK);
  } catch {
    throw new Error(`File not found or not readable: ${filePath}`);
  }

  const args = ["--output=JSON", ...minAlertArgs(options)];

  // Without a per-call config, runVale applies VALE_CONFIG_PATH if set; otherwise Vale searches
  // upward from the file's location
  if (configPath) {
    args.push(`--config=${configPath}`);
    console.error(`Using explicit config: ${configPath}`);
  } else {
    console.error(`Letting Vale search for config from: ${path.dirname(absolutePath)}`);
  }

  args.push(absolutePath);

  // Run Vale from the file's directory so it searches upward from there
  const { stdout } = await runVale(args, { cwd: path.dirname(absolutePath) });

  // Parse output
  return buildResult(parseValeOutput(stdout), absolutePath, absolutePath, options);
}

/**
 * Runs Vale on every supported file in a directory (recursively)
 */
export async function checkDirectory(
  dirPath: string,
  configPath?: string,
  options: CheckOptions = {}
): Promise<CheckFileResult> {
  const absolutePath = path.resolve(process.cwd(), dirPath);
  await assertPathAllowed(absolutePath);
  if (configPath) {
    configPath = path.resolve(configPath); // Vale runs from the target dir, not ours
    await assertPathAllowed(configPath);
  }

  try {
    if (!(await fs.stat(absolutePath)).isDirectory()) throw new Error();
  } catch {
    throw new Error(`Directory not found: ${dirPath}`);
  }

  const args = ["--output=JSON", ...minAlertArgs(options)];
  if (configPath) args.push(`--config=${configPath}`);
  args.push(absolutePath);

  const { stdout } = await runVale(args, { cwd: absolutePath });
  return buildResult(parseValeOutput(stdout), absolutePath, absolutePath, options, true);
}

/**
 * Runs Vale on text passed directly (via stdin)
 */
export async function checkText(
  text: string,
  textFileExt?: string,
  configPath?: string,
  options: CheckOptions = {}
): Promise<CheckFileResult> {
  // Check to see of any text was sent
  if (!text || text.trim() === "") {
    throw new Error(`No text found to check. Make sure the text has content that is not only whitespace.`);
  }
  if (Buffer.byteLength(text, "utf-8") > MAX_TEXT_BYTES) {
    throw new Error(`Text is too large to check (limit is ${MAX_TEXT_BYTES} bytes).`);
  }

  const args: string[] = [];
  if (textFileExt) {
    // Clean the provided file extension and
    //  confirm it's in a valid format,
    //  such as: "md", ".md", "txt", ".txt", or "docx"
    const trimmedExt = textFileExt.trim();
    const extPattern = /^\.?[a-zA-Z0-9]+$/;
    if (extPattern.test(trimmedExt)) {
      // If a file extension is provided, we can use Vale's --ext flag to help it apply the correct rules
      const normalizedExt = trimmedExt.startsWith(".") ? trimmedExt : `.${trimmedExt}`;
      args.push(`--ext=${normalizedExt}`);
      console.error(`Using file extension for Vale: ${normalizedExt}`);
    } else {
      // If the provided extension is not valid, throw an exception
      throw new Error(`Vale doesn't allow a text file extension of: "${textFileExt}". Allowed format is an optional leading dot followed by letters and digits.`
      );
    }
  }
  if (configPath) {
    configPath = path.resolve(configPath);
    await assertPathAllowed(configPath);
    args.push(`--config=${configPath}`);
    console.error(`Using explicit config: ${configPath}`);
  } else {
    console.error(`Using Vale defaults or searching for config from current directory`);
  }
  args.push("--output=JSON", ...minAlertArgs(options));

  // Vale has no stdin flag; with no file argument it reads stdin
  const { stdout } = await runVale(args, { cwd: process.cwd(), input: text });

  // Parse output
  return buildResult(parseValeOutput(stdout), `stdin`, `text input`, options);
}

/** The parts of `vale ls-config` output used for rule discovery */
interface ValeLsConfig {
  Paths?: string[];
  ConfigFiles?: string[];
  GBaseStyles?: string[] | null;
  SBaseStyles?: Record<string, string[]>;
  SChecks?: Record<string, Record<string, boolean>>;
  SLevels?: Record<string, Record<string, string>>;
}

async function loadLsConfig(configPath?: string): Promise<ValeLsConfig> {
  const args = ["ls-config"];
  let cwd = process.cwd();
  if (configPath) {
    configPath = path.resolve(configPath);
    await assertPathAllowed(configPath);
    args.push(`--config=${configPath}`);
    cwd = path.dirname(configPath);
  }
  const { stdout } = await runVale(args, { cwd });
  // Same shape check as lint output: config errors come back as {Code, Text}
  return parseValeOutput(stdout) as unknown as ValeLsConfig;
}

/**
 * Reads the top-level scalar keys of a rule's YAML, including block scalars
 * (`message: >` folded, `message: |` literal).
 * shortcut: line-based, not a YAML parser; flow/quoted values spanning several
 * lines and anchors/aliases are not handled. Upgrade to a YAML library if
 * rules in the wild need them.
 */
function parseRuleYaml(source: string): Record<string, string> {
  const fields: Record<string, string> = {};
  const lines = source.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(extends|message|level|link|description):\s*(.*?)\s*$/);
    if (!m || m[1] in fields) continue;
    const block = m[2].match(/^([>|])[+-]?$/);
    if (block) {
      const body: string[] = [];
      while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || lines[i + 1].trim() === "")) {
        body.push(lines[++i].trim());
      }
      fields[m[1]] = (block[1] === ">" ? body.join(" ").replace(/\s+/g, " ") : body.join("\n")).trim();
    } else {
      fields[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2");
    }
  }
  return fields;
}

/** Style dirs hold rules as <StylesPath>/<Style>/<Rule>.yml */
async function findStyleDir(paths: string[], style: string): Promise<string | undefined> {
  for (const base of paths) {
    const dir = path.join(base, style);
    try {
      if ((await fs.stat(dir)).isDirectory()) return dir;
    } catch {
      // not in this path
    }
  }
  return undefined;
}

function buildRuleInfo(
  style: string,
  rule: string,
  fields: Record<string, string>,
  config: ValeLsConfig
): RuleInfo {
  const name = `${style}.${rule}`;
  const sections: RuleInfo["sections"] = [];
  const bases: Record<string, string[]> = { ...config.SBaseStyles };
  if (config.GBaseStyles?.length) bases["(global)"] = config.GBaseStyles;
  for (const [glob, styles] of Object.entries(bases)) {
    if (!styles.includes(style)) continue;
    sections.push({
      glob,
      enabled: config.SChecks?.[glob]?.[name] !== false,
      level: config.SLevels?.[glob]?.[name] ?? fields.level,
    });
  }
  return {
    name,
    style,
    extends: fields.extends,
    level: fields.level,
    message: fields.message || undefined,
    description: fields.description || undefined,
    link: fields.link || undefined,
    sections,
  };
}

/**
 * Vale's built-in "Vale" style has no files on disk; these are described from
 * https://vale.sh/docs/styles#built-in-style. Levels aren't listed because
 * they come from the user's config.
 */
const BUILTIN_VALE_RULES: Record<string, { extends: string; description: string }> = {
  Avoid: {
    extends: "existence",
    description: "Flags terms in the vocabulary's reject list (vocabularies/<Name>/reject.txt).",
  },
  Repetition: {
    extends: "repetition",
    description: "Flags accidentally repeated words, such as \"the the\".",
  },
  Spelling: {
    extends: "spelling",
    description: "Flags misspelled words using Vale's dictionaries plus the vocabulary's accept list.",
  },
  Terms: {
    extends: "substitution",
    description: "Enforces the casing and spelling of terms in the vocabulary's accept list.",
  },
};
const BUILTIN_DOCS = "https://vale.sh/docs/styles#built-in-style";

function builtinRule(ruleName: string, config: ValeLsConfig): RuleInfo | undefined {
  const b = BUILTIN_VALE_RULES[ruleName];
  if (!b) return undefined;
  return {
    ...buildRuleInfo("Vale", ruleName, { extends: b.extends, description: b.description, link: BUILTIN_DOCS }, config),
    builtin: true,
  };
}

/**
 * Lists the rules of the styles the active config uses (optionally one style).
 * Vale's built-in "Vale" style is listed from documentation, since it has no
 * files, unless the user has their own style directory named "Vale".
 */
export async function listRules(
  configPath?: string,
  style?: string,
  maxRules?: number
): Promise<ListRulesResult> {
  const config = await loadLsConfig(configPath);
  const paths = config.Paths ?? [];
  const active = new Set<string>([
    ...(config.GBaseStyles ?? []),
    ...Object.values(config.SBaseStyles ?? {}).flat(),
  ]);
  const styles = style ? [style].filter((s) => active.has(s)) : [...active].sort();
  if (style && styles.length === 0) {
    throw new Error(`Style "${style}" is not used by the active Vale config.`);
  }

  const rules: RuleInfo[] = [];
  for (const s of styles) {
    const dir = await findStyleDir(paths, s);
    if (!dir) {
      if (s === "Vale") {
        for (const name of Object.keys(BUILTIN_VALE_RULES)) rules.push(builtinRule(name, config)!);
      }
      continue;
    }
    await assertPathAllowed(dir);
    for (const file of (await fs.readdir(dir)).filter((f) => /\.ya?ml$/.test(f)).sort()) {
      const fields = parseRuleYaml(await fs.readFile(path.join(dir, file), "utf-8"));
      rules.push(buildRuleInfo(s, file.replace(/\.ya?ml$/, ""), fields, config));
    }
  }

  const truncated = maxRules !== undefined && rules.length > maxRules;
  return { rules: truncated ? rules.slice(0, maxRules) : rules, total: rules.length, truncated };
}

/**
 * Returns one rule's YAML definition and where it is active.
 * `rule` is "Style.Rule" as shown in lint results (the `check` field).
 */
export async function explainRule(rule: string, configPath?: string): Promise<ExplainRuleResult> {
  // Segment whitelist: also prevents path traversal via the rule name
  if (!/^[\w-]+(\.[\w-]+)+$/.test(rule)) {
    throw new Error(`Invalid rule name "${rule}". Expected the form "Style.Rule", e.g. "write-good.Passive".`);
  }
  const dot = rule.indexOf(".");
  const style = rule.slice(0, dot);
  const ruleName = rule.slice(dot + 1);

  const config = await loadLsConfig(configPath);
  const dir = await findStyleDir(config.Paths ?? [], style);
  const notFound = () => new Error(`Rule ${rule} was not found in any StylesPath of the active config.`);
  // Built-in Vale.* rules have no file; describe them unless the user has their own "Vale" style dir
  const builtin = !dir && style === "Vale" ? builtinRule(ruleName, config) : undefined;
  if (builtin) return { rule: builtin };
  if (!dir) throw notFound();

  let file: string | undefined;
  for (const ext of [".yml", ".yaml"]) {
    const candidate = path.join(dir, ruleName + ext);
    try {
      await fs.access(candidate, fsSync.constants.R_OK);
      file = candidate;
      break;
    } catch {
      // try next extension
    }
  }
  if (!file) throw notFound();
  await assertPathAllowed(file);

  const definition = await fs.readFile(file, "utf-8");
  return {
    rule: buildRuleInfo(style, ruleName, parseRuleYaml(definition), config),
    file,
    definition,
  };
}

/**
 * Describes the Vale setup in use: config path, declared packages and the
 * styles actually present on the StylesPath. Best-effort: anything that can't
 * be read (no config, access denied) is left empty rather than failing status.
 */
export async function getValeSetup(configPath?: string): Promise<ValeSetupInfo> {
  const set = configPath ?? configuredConfigPath();
  const info: ValeSetupInfo = { configPath: set, configFiles: [], packages: [], installedStyles: [] };

  try {
    const config = await loadLsConfig(configPath);
    info.configFiles = config.ConfigFiles ?? [];
    const found = new Set<string>();
    for (const base of config.Paths ?? []) {
      try {
        await assertPathAllowed(base);
        for (const e of await fs.readdir(base, { withFileTypes: true })) {
          // "config" holds vocabularies and other non-style data
          if (e.isDirectory() && e.name !== "config") found.add(e.name);
        }
      } catch {
        // missing or not allowed
      }
    }
    info.installedStyles = [...found].sort();
  } catch (error) {
    info.error = error instanceof Error ? error.message : String(error);
  }

  if (!info.configFiles.length && set) info.configFiles = [set];
  // Vale lists a global config before the project one, so the last is the most specific
  info.configPath ??= info.configFiles.at(-1);

  const packages = new Set<string>();
  for (const file of info.configFiles) {
    try {
      await assertPathAllowed(file);
      const m = (await fs.readFile(file, "utf-8")).match(/^\s*Packages\s*=\s*(.+)$/m);
      for (const p of m?.[1].split(",") ?? []) if (p.trim()) packages.add(p.trim());
    } catch {
      // unreadable or outside VALE_ALLOWED_ROOTS: report no packages from it
    }
  }
  info.packages = [...packages];
  return info;
}
