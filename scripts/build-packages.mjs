#!/usr/bin/env node
// Generates every distribution manifest (Claude Code/Cursor/Codex plugins, Gemini
// extension, MCP Registry, Glama, MCPB) from ONE place:
//   - packaging/metadata.json  (names, links, env vars)
//   - package.json             (version)
//   - the built server itself  (tools and prompts, read over real MCP)
// Usage:
//   node scripts/build-packages.mjs           write the committed files
//   node scripts/build-packages.mjs --check   fail if any committed file is stale
//   node scripts/build-packages.mjs --mcpb    also stage dist/mcpb/ for `mcpb pack`
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const flags = new Set(process.argv.slice(2));
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const pkg = read("package.json");
const meta = read("packaging/metadata.json");
const version = pkg.version;
const isPrerelease = version.includes("-");
// The Claude plugin directory rejects "@latest", so plugin/ pins the last stable
// release: a prerelease keeps whatever is already pinned.
const claudeManifest = "plugin/.claude-plugin/plugin.json";
const claudeVersion = isPrerelease && fs.existsSync(path.join(root, claudeManifest)) ? read(claudeManifest).version : version;

/** Ask the built server what it exposes, so manifests can never drift from the code. */
async function introspect() {
  const client = new Client({ name: "package-builder", version: "0.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(root, "build", "index.js")],
    cwd: root,
    stderr: "ignore",
  });
  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    const { prompts } = await client.listPrompts();
    const full = [];
    for (const p of prompts) {
      // Fill each required argument with the host's argument placeholder so the
      // prompt text becomes a reusable slash command.
      const required = (p.arguments ?? []).filter((a) => a.required);
      const args = Object.fromEntries(required.map((a, i) => [a.name, i === 0 ? "$ARGUMENTS" : `$${i + 1}`]));
      const got = await client.getPrompt({ name: p.name, arguments: args });
      const text = got.messages.map((m) => (m.content.type === "text" ? m.content.text : "")).join("\n");
      full.push({ ...p, text, placeholders: required.map((a) => a.name) });
    }
    return { tools, prompts: full };
  } finally {
    await client.close();
  }
}

const commandDirs = ["commands", "plugin/commands"];
const json = (o) => JSON.stringify(o, null, 2) + "\n";
const kebab = (s) => s.replaceAll("_", "-");
const author = meta.author;

function build({ tools, prompts }) {
  const files = new Map();
  const mcpServers = { [meta.serverKey]: { command: meta.command, args: meta.args } };

  // Claude Code plugin (self-contained in plugin/) + marketplace
  files.set(claudeManifest, json({
    name: meta.id,
    version: claudeVersion,
    description: meta.shortDescription,
    author: { name: author.name, url: author.url },
    homepage: meta.homepage,
    repository: meta.repository.url,
    license: meta.license,
    keywords: meta.keywords,
    mcpServers: "./mcp.json",
  }));
  files.set(".claude-plugin/marketplace.json", json({
    name: meta.id,
    description: meta.shortDescription,
    owner: { name: author.name, url: author.url },
    plugins: [{
      name: meta.id,
      source: "./plugin",
      description: meta.shortDescription,
      version: claudeVersion,
      category: meta.claudeCategory,
      keywords: meta.keywords,
      homepage: meta.homepage,
    }],
  }));

  files.set("plugin/mcp.json", json({
    mcpServers: { [meta.serverKey]: { command: meta.command, args: ["-y", `${meta.npmPackage}@${claudeVersion}`] } },
  }));
  files.set("plugin/LICENSE", fs.readFileSync(path.join(root, "LICENSE"), "utf8"));

  // MCP server definition shared by the Codex and Cursor plugins. Deliberately not
  // ".mcp.json": Claude Code would also load that as this repo's own project config.
  files.set("mcp.json", json({ mcpServers }));

  // Cursor plugin
  files.set(".cursor-plugin/plugin.json", json({
    name: meta.id,
    displayName: meta.displayName,
    version,
    description: meta.shortDescription,
    author: { name: author.name, url: author.url },
    homepage: meta.homepage,
    repository: meta.repository.url,
    license: meta.license,
    keywords: meta.keywords,
  }));

  // Codex plugin
  files.set(".codex-plugin/plugin.json", json({
    name: meta.id,
    version,
    description: meta.shortDescription,
    author: { name: author.name, url: author.url },
    homepage: meta.homepage,
    repository: meta.repository.url,
    license: meta.license,
    keywords: meta.keywords,
    mcpServers: "./mcp.json",
  }));

  // Slash commands from the server's own prompts (Claude Code / Cursor)
  for (const p of prompts) {
    const command = `---\ndescription: ${p.description ?? p.title}\nargument-hint: ${p.placeholders.map((n) => `<${n}>`).join(" ")}\n---\n\n${p.text}\n`;
    for (const dir of commandDirs) files.set(`${dir}/${kebab(p.name)}.md`, command);
  }

  // Gemini CLI extension
  files.set("gemini-extension.json", json({
    name: meta.id,
    version,
    description: meta.shortDescription,
    mcpServers,
    contextFileName: "GEMINI.md",
  }));
  files.set("GEMINI.md", `# ${meta.displayName}\n\n${meta.context}\n`);

  // Official MCP Registry (version must be pinned; the registry rejects "latest")
  files.set("server.json", json({
    $schema: "https://static.modelcontextprotocol.io/schemas/2025-10-17/server.schema.json",
    name: meta.registryName,
    description: meta.registryDescription,
    repository: meta.repository,
    version,
    packages: [{
      registryType: "npm",
      identifier: meta.npmPackage,
      version,
      runtimeHint: "npx",
      transport: { type: "stdio" },
      environmentVariables: meta.env.map((e) => ({
        name: e.name,
        description: e.description,
        isRequired: false,
        format: "string",
      })),
    }],
  }));

  // Glama listing
  files.set("glama.json", json({
    $schema: "https://glama.ai/mcp/schemas/server.json",
    maintainers: [meta.githubOwner],
  }));

  return files;
}

function mcpbManifest({ tools, prompts }) {
  return {
    manifest_version: "0.3",
    name: meta.id,
    display_name: meta.displayName,
    version,
    description: meta.shortDescription,
    long_description: meta.longDescription,
    author: { name: author.name, url: author.url },
    repository: { type: "git", url: meta.repository.url },
    homepage: meta.homepage,
    documentation: meta.homepage,
    support: meta.issues,
    license: meta.license,
    keywords: meta.keywords,
    server: {
      type: "node",
      entry_point: "build/index.js",
      mcp_config: {
        command: "node",
        args: ["${__dirname}/build/index.js"],
        env: Object.fromEntries(meta.env.map((e) => [e.name, `\${user_config.${e.name.toLowerCase()}}`])),
      },
    },
    tools: tools.map((t) => ({ name: t.name, description: t.description })),
    tools_generated: false,
    prompts: prompts.map((p) => ({
      name: p.name,
      description: p.description,
      arguments: p.placeholders,
      text: p.text.replaceAll("$ARGUMENTS", `\${arguments.${p.placeholders[0]}}`),
    })),
    user_config: Object.fromEntries(meta.env.map((e) => [e.name.toLowerCase(), {
      type: e.type,
      title: e.title,
      description: e.description,
      required: false,
      default: "",
    }])),
    compatibility: { platforms: ["darwin", "win32", "linux"], runtimes: { node: ">=22.0.0" } },
  };
}

const surface = await introspect();
const files = build(surface);
// commands/ dirs are wholly generated, so anything else in them belongs to a removed or renamed prompt
const orphans = commandDirs
  .flatMap((dir) => (fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir)) : []).map((f) => `${dir}/${f}`))
  .filter((rel) => rel.endsWith(".md") && !files.has(rel));

if (flags.has("--check")) {
  const stale = [...orphans];
  for (const [rel, content] of files) {
    const abs = path.join(root, rel);
    if (!fs.existsSync(abs) || fs.readFileSync(abs, "utf8") !== content) stale.push(rel);
  }
  if (stale.length) {
    console.error(`Generated packaging files are out of date:\n  ${stale.join("\n  ")}\nRun: npm run package`);
    process.exit(1);
  }
  console.log(`All ${files.size} generated packaging files are up to date (v${version}${isPrerelease ? ", prerelease" : ""}).`);
} else {
  for (const rel of orphans) fs.rmSync(path.join(root, rel));
  for (const [rel, content] of files) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  }
  console.log(`Wrote ${files.size} packaging files for v${version}.`);
}

if (flags.has("--mcpb")) {
  const stage = path.join(root, "dist", "mcpb");
  fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(stage, { recursive: true });
  fs.cpSync(path.join(root, "build"), path.join(stage, "build"), { recursive: true });
  for (const f of ["package.json", "package-lock.json", "readme.md", "LICENSE"]) {
    fs.copyFileSync(path.join(root, f), path.join(stage, f));
  }
  fs.writeFileSync(path.join(stage, "manifest.json"), json(mcpbManifest(surface)));
  console.log(`Staged MCPB bundle in ${path.relative(root, stage)} (run npm install --omit=dev there, then mcpb pack).`);
}
