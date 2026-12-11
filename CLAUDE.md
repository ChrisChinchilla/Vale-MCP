# Vale MCP Server

MCP (Model Context Protocol) server that exposes [Vale](https://vale.sh/) prose
linting to AI coding assistants (Claude Desktop, Cursor, etc.) over stdio.

## Architecture

- `src/index.ts` — MCP server entry point, built on the high-level `McpServer`
  API (`registerTool`, zod input/output schemas — not the low-level `Server`
  class, which the SDK now marks `@deprecated` for anything but advanced use
  cases). Handles CLI flags (`--debug`, `--help`, `--version`) and resolves
  the active `.vale.ini` on startup.
- `src/vale-runner.ts` — wrapper around the `vale` binary (always `execFile`,
  never a shell string — see history): install
  detection, `check_file`, `check_text`, `vale sync`. Vale runs with a
  different cwd than the server, so any path passed to it (especially
  `config_path`) must be made absolute first.
- `src/config.ts` — `configuredConfigPath` (`VALE_CONFIG_PATH`, empty = unset)
  and `assertPathAllowed` (`VALE_ALLOWED_ROOTS`). Config discovery is Vale's own.
- `src/types.ts` — shared TypeScript types.
- Build output goes to `build/` (compiled JS is committed — the `bin` entry
  point `vale-cli` points at `build/index.js`).

### Packaging and distribution

- `packaging/metadata.json` is the only hand-edited source for manifests;
  `scripts/build-packages.mjs` spawns the **built** server, reads its tools and
  prompts over MCP, and writes the committed manifests (`.claude-plugin/`,
  `.cursor-plugin/`, `.codex-plugin/`, `mcp.json`, `commands/`,
  `gemini-extension.json`, `GEMINI.md`, `server.json`,
  `glama.json`). Never edit those by hand; run `npm run package`.
  `npm version` runs it automatically (`version` script). CI and
  `test/packaging.test.mjs` fail if they are stale.
- The Claude plugin lives in `plugin/` (only its `README.md` and icon are
  hand-written) and pins the last stable version, as the Claude directory
  requires; a prerelease bump leaves the pin alone. Cursor, Codex and Gemini
  launch `vale-mcp@latest`. `server.json` pins the version for the registry.
- The `.mcpb` is built in `dist/` (gitignored) by `npm run package:mcpb` and
  uploaded by the `mcpb` job in `publish.yml`; the `registry` job publishes
  `server.json` for stable releases only.

### Resources and prompts

- Resource `vale://config` — the active `.vale.ini` (from `getValeSetup`,
  checked with `assertPathAllowed`).
- Prompts `fix_style_issues`, `review_text`, `explain_style_rule` — plain
  instruction templates that tell the assistant which tools to call; they
  contain no logic, so keep tool names in them in sync with the tools.

### Tools exposed

- `vale_status` — check Vale is installed, with platform install instructions.
- `vale_sync` — run `vale sync` to download style packages (fixes E201 missing-style errors).
- `check_file` — lint a file path.
- `vale_status` also reports config path / packages / installed styles via
  `getValeSetup` (best-effort, never fails the status call).
- `list_rules` / `explain_rule` — read rule YAML from the StylesPath dirs that
  `vale ls-config` reports (Vale has no "list rules" command). `explain_rule`
  only accepts `Style.Rule` names matching a segment whitelist (path-traversal
  guard) and both honour `VALE_ALLOWED_ROOTS`.
- `check_directory` — lint a directory recursively; issues carry their `file`.
  `check_file`/`check_text`/`check_directory` share `min_severity`/`max_issues`
  filters (applied in `buildResult`, not via Vale's `--minAlertLevel`).
- `check_text` — lint a text string directly. Note: Vale has no stdin support
  for this — see history entry below before changing it.

### Config resolution priority

1. `config_path` passed to a tool
2. `VALE_CONFIG_PATH`, only if set and non-empty
3. Vale's own search (upward from the target, then the user's global config)

Never let the Vale process see `VALE_CONFIG_PATH`; `runVale` turns it into
`--config`. See history before changing this.

## Commands

```bash
npm run build          # tsc + chmod the built entry point executable
npm run watch           # tsc --watch
npm start                # run build/index.js
npm run install:global  # npm link, exposes `vale-cli` globally
```

`npm test` builds and runs `test/*.test.mjs` against `build/` (needs `vale` on
PATH). `test/runner.test.mjs` covers `vale-runner.ts` directly;
`test/server.test.mjs` spawns the built server and calls tools through the real
MCP client, so new tools/inputs in `src/index.ts` should get a test there. CI also fails if `build/` differs from a fresh build.

## Conventions

- TypeScript, ES modules (`"type": "module"` — use `.js` extensions in
  relative imports, per NodeNext resolution).
- Requires Node >= 22 and Vale >= 3.0 (see readme.md for install docs).
- `build/` is committed to the repo (it ships via `files` in package.json) —
  keep it in sync with `src/` when committing source changes.
- Release and marketplace tasks live in `MARKETPLACES.md`, other work in
  `ROADMAP.md`; tick them off as they're done.
- Release-facing changes go in `CHANGELOG.md`. Project-internal reasoning,
  decisions, and session history go in [.claude/history.md](.claude/history.md)
  — check it before touching `check_text`/stdin handling or config discovery,
  both of which have already had non-obvious fixes.
