# Vale MCP Server

A [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server that integrates [Vale](https://vale.sh/) prose linting into AI coding assistants like Claude Desktop, Cursor, and other MCP-compatible tools.

## Overview

This MCP server provides AI assistants with the ability to check files for style and grammar issues using Vale's powerful linting engine. It automatically discovers Vale configuration files and provides formatted, actionable feedback about writing quality.

## Quick install

[<img src="https://img.shields.io/badge/VS_Code-VS_Code?style=flat-square&label=Install%20Server&color=0098FF" alt="Install in VS Code">](https://insiders.vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522vale%2522%252C%2522command%2522%253A%2522npx%2522%252C%2522args%2522%253A%255B%2522vale-mcp%2540latest%2522%255D%257D) [<img alt="Install in VS Code Insiders" src="https://img.shields.io/badge/VS_Code_Insiders-VS_Code_Insiders?style=flat-square&label=Install%20Server&color=24bfa5">](https://insiders.vscode.dev/redirect?url=vscode-insiders%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522vale%2522%252C%2522command%2522%253A%2522npx%2522%252C%2522args%2522%253A%255B%2522vale-mcp%2540latest%2522%255D%257D) [<img src="https://cursor.com/deeplink/mcp-install-dark.svg" alt="Install in Cursor">](https://cursor.com/install-mcp?name=Vale&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyJ2YWxlLW1jcEBsYXRlc3QiXX0=)

## Features

- ✅ File linting: Check any text file for style issues with Vale
- 🔍 Smart configuration discovery: Automatically finds `.vale.ini` files using Vale's native upward search
- 🎯 No setup needed: your usual `.vale.ini` files are used; `VALE_CONFIG_PATH` optionally picks one instead
- 📊 Rich formatting: Returns markdown-formatted results with emojis and severity grouping
- 🛡️ Graceful degradation: Provides helpful installation guidance when Vale isn't installed
- 🐛 Debug mode: Optional debug logging for troubleshooting
- 📦 Style sync: Download Vale style packages with `vale_sync` tool

## System requirements

- **Node.js:** Version 22 or higher
- **Vale:** Version 3.0 or higher

## Ways to install

| Client | How | Details |
| --- | --- | --- |
| Claude Desktop | `.mcpb` extension, or config file | [Claude Desktop](#claude-desktop) |
| Claude Code, Claude Cowork | Plugin | [Claude plugin](#claude-plugin) |
| Gemini CLI | Extension | [Gemini CLI](#gemini-cli) |
| Cursor | Install badge or config file | [Cursor](#cursor) |
| VS Code | Install badge or settings | [VS Code](#vs-code-github-copilot) |
| Codex CLI, Windsurf, Zed | Config file | sections below |

Every option runs the server on your computer, so Vale must be installed there.

## Installation

### Using npx (no install required)

You can run Vale MCP directly using `npx` without installing it globally:

```bash
npx vale-mcp@latest
```

This is the recommended approach for most users and is what the quick install badges above use.

### Global install via npm

Install the `vale-mcp` package globally to create system-wide `vale-mcp` and `vale-cli` commands (both run the same server):

```bash
npm install -g vale-mcp
```

To uninstall:

```bash
npm uninstall -g vale-mcp
```

### Build from source

```bash
# Clone or navigate to the project directory
cd Vale-MCP

# Install dependencies
npm install

# Build the TypeScript project
npm run build

# Install globally (creates a system-wide vale-cli command)
npm run install:global
```

This creates a global `vale-cli` command that you can use from anywhere, making it easy to configure in AI assistants.

To uninstall:

```bash
npm run uninstall:global
```

**Note:** If you're actively developing and making changes, you can skip global installation and use the absolute path to `build/index.js` instead (see integration examples below).

## Using with AI assistants

AI coding assistants that support the MCP standard can integrate the Vale MCP server.

### Claude Desktop

Add the Vale MCP server to your Claude Desktop configuration file:

**macOS:** `~/Library/Application Support/Claude/claude_desktop_config.json`

**Windows:** `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "vale": {
      "command": "npx",
      "args": ["vale-mcp@latest"]
    }
  }
}
```

**Using global install:**

```json
{
  "mcpServers": {
    "vale": {
      "command": "vale-cli",
      "args": []
    }
  }
}
```

For debug mode:

```json
{
  "mcpServers": {
    "vale": {
      "command": "npx",
      "args": ["vale-mcp@latest", "--debug"]
    }
  }
}
```

Restart Claude Desktop after updating the configuration.

### Claude Desktop one-click bundle

From the first release after 0.3.1, each [GitHub release](https://github.com/ChrisChinchilla/Vale-MCP/releases) attaches a `vale-mcp-<version>.mcpb` file. Open it with Claude Desktop (or drag it into Settings, Extensions) to install without editing any JSON. You still need [Vale](https://vale.sh/) installed.

Both settings are optional:

- **Vale config file:** leave empty and Vale finds your `.vale.ini` files as usual, including one in your home directory. If set, that file is used instead.
- **Allowed folders:** limits which folders can be linted (see [Restricting file access](#restricting-file-access)).

To build the bundle yourself (macOS, Linux or Windows), run `npm ci` and `npm run package:mcpb`. The file appears in `dist/`.

### Claude plugin

In Claude Code:

```bash
/plugin marketplace add ChrisChinchilla/Vale-MCP
/plugin install vale-mcp@vale-mcp
```

This adds the MCP server plus the `/vale-mcp:fix-style-issues`, `/vale-mcp:review-text` and `/vale-mcp:explain-style-rule` commands. The plugin runs the latest server published to npm.

Plugins with a local server also load in Claude Cowork sessions that run on your computer. They don't run in claude.ai chat.

### Gemini CLI

Works from the first release after 0.3.1.

```bash
gemini extensions install https://github.com/ChrisChinchilla/Vale-MCP
```

### Codex CLI

Add to `~/.codex/config.toml`:

```toml
[mcp_servers.vale]
command = "npx"
args = ["-y", "vale-mcp@latest"]
```

### Windsurf

Add to `~/.codeium/windsurf/mcp_config.json`:

```json
{ "mcpServers": { "vale": { "command": "npx", "args": ["-y", "vale-mcp@latest"] } } }
```

### Zed

Add to your Zed `settings.json`:

```json
{ "context_servers": { "vale": { "source": "custom", "command": "npx", "args": ["-y", "vale-mcp@latest"] } } }
```

### Cursor plugin

This repository also contains a Cursor plugin (`.cursor-plugin/`). It isn't in the Cursor marketplace yet; use the [install badge or manual setup](#cursor).

### Registries

Stable releases after 0.3.1 are published to the official [MCP Registry](https://registry.modelcontextprotocol.io) as `io.github.ChrisChinchilla/vale-mcp`.

### Claude.ai chat and ChatGPT

These need a remote (HTTPS) MCP server. Vale MCP runs locally next to your Vale install, so they aren't supported.

### VS Code (GitHub Copilot)

[<img src="https://img.shields.io/badge/VS_Code-VS_Code?style=flat-square&label=Install%20Server&color=0098FF" alt="Install in VS Code">](https://insiders.vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522vale%2522%252C%2522command%2522%253A%2522npx%2522%252C%2522args%2522%253A%255B%2522vale-mcp%2540latest%2522%255D%257D) [<img alt="Install in VS Code Insiders" src="https://img.shields.io/badge/VS_Code_Insiders-VS_Code_Insiders?style=flat-square&label=Install%20Server&color=24bfa5">](https://insiders.vscode.dev/redirect?url=vscode-insiders%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522vale%2522%252C%2522command%2522%253A%2522npx%2522%252C%2522args%2522%253A%255B%2522vale-mcp%2540latest%2522%255D%257D)

You can also add the Vale MCP server to VS Code manually:

#### Option A: Command Palette (easiest)

1. Open the Command Palette: Press `Ctrl+Shift+P` (Windows/Linux) or `Cmd+Shift+P` (Mac)
2. Run: Type `MCP: Add Server` and select it
3. Provide server information:
   - **Name:** `vale` (or any name you prefer)
   - **Type:** Select `stdio`
   - **Command:** `npx` (recommended, no install needed), `vale-cli` (if installed globally), or `node`
   - **Arguments:**
     - If using `npx`: Add `vale-mcp@latest`
     - If using `vale-cli`: Leave empty or add `--debug`
     - If using `node`: Add the path like `/Users/fabri/repos/FrankenMCP/Vale-MCP/build/index.js`
4. Choose scope: User configuration (global) or Workspace (project-specific)

#### Option B: Manual configuration

Add to your VS Code settings file:

**Using npx (no install needed):**

```json
{
  "github.copilot.chat.mcp.servers": {
    "vale": {
      "command": "npx",
      "args": ["vale-mcp@latest"]
    }
  }
}
```

**Using global install:**

```json
{
  "github.copilot.chat.mcp.servers": {
    "vale": {
      "command": "vale-cli",
      "args": []
    }
  }
}
```

**Using absolute path (no global install needed):**

```json
{
  "github.copilot.chat.mcp.servers": {
    "vale": {
      "command": "node",
      "args": ["/absolute/path/to/Vale-MCP/build/index.js"]
    }
  }
}
```

**With debug mode:**

```json
{
  "github.copilot.chat.mcp.servers": {
    "vale": {
      "command": "npx",
      "args": ["vale-mcp@latest", "--debug"]
    }
  }
}
```

**Verify in VS Code:**

- Open GitHub Copilot Chat
- Type `/mcp` to see available MCP tools
- The Vale tools should appear in the list

### Cursor

[<img src="https://cursor.com/deeplink/mcp-install-dark.svg" alt="Install in Cursor">](https://cursor.com/install-mcp?name=Vale&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyJ2YWxlLW1jcEBsYXRlc3QiXX0=)

You can also add the Vale MCP server manually (follow [Cursor's MCP documentation](https://docs.cursor.com/advanced/model-context-protocol)):

**Using npx (no install needed):**

```json
{
  "mcpServers": {
    "vale": {
      "command": "npx",
      "args": ["vale-mcp@latest"]
    }
  }
}
```

**Using global install:**

```json
{
  "mcpServers": {
    "vale": {
      "command": "vale-cli"
    }
  }
}
```

**Using absolute path:**

```json
{
  "mcpServers": {
    "vale": {
      "command": "node",
      "args": ["/absolute/path/to/Vale-MCP/build/index.js"]
    }
  }
}
```

### Using a specific Vale configuration

This is optional. Without it, Vale finds your `.vale.ini` files as usual. To use one particular file instead, set the `VALE_CONFIG_PATH` environment variable:

```json
{
  "mcpServers": {
    "vale": {
      "command": "npx",
      "args": ["vale-mcp@latest"],
      "env": {
        "VALE_CONFIG_PATH": "/path/to/your/.vale.ini"
      }
    }
  }
}
```

### Restricting file access

By default `check_file` and `check_directory` can read any file the server process can. To limit it,
set `VALE_ALLOWED_ROOTS` to one or more directories (separated by `:` on
macOS/Linux, `;` on Windows). Files and `config_path` values outside those
directories, including via symlinks, are rejected:

```json
"env": {
  "VALE_ALLOWED_ROOTS": "/path/to/docs:/path/to/other/docs"
}
```

Vale runs have a 60 second timeout (5 minutes for `vale_sync`), and
`check_text` accepts up to 1 MB of text. Set `VALE_TIMEOUT_MS` (milliseconds)
to change the 60 second limit, for example on very large directories.

## Usage examples

Once configured, you can ask your AI assistant to:

- "Check docs/guide.md using Vale"
- "Lint this markdown file for style issues"
- "What style issues does Vale find in README.md?"
- "Run `vale_sync` to download the style packages"
- "Is Vale installed on this system?"

## Available tools

The server provides these MCP tools:

### `vale_status`

Check if you have installed Vale and can access it.

**Returns:**

- Installation status (installed/not installed)
- Vale version (if installed)
- Platform-specific installation instructions (if not installed)
- When installed: the active config path, the packages declared in its
  `Packages` line, and the style folders found on the StylesPath
  (`installed_styles`). A declared package missing from the installed styles
  usually means `vale_sync` hasn't been run.

**Example usage in AI:**

> "Is Vale installed on this system?"

### `vale_sync`

Download Vale styles and packages by running `vale sync`. Use this when you encounter errors about missing styles directories.

**Parameters:**

- `config_path` (optional): Path to `.vale.ini` file. If not provided, uses `VALE_CONFIG_PATH` if set, otherwise Vale's own `.vale.ini` search.

**Returns:**

- Success/failure status
- Output from the sync operation
- Helpful error messages if sync fails

**When to use:**

- When you see E100 errors: `"The path '/path/to/styles' does not exist"`
- After creating or updating a `.vale.ini` file
- When adding new packages to your Vale configuration

**Example usage in AI:**

> "Run `vale_sync` to download the required styles"

### `check_file`

Lint a file at a specific path against Vale style rules.

**Parameters:**

- `path` (required): Absolute or relative path to the file
- `config_path` (optional): Path to a `.vale.ini` to use
- `min_severity` (optional): `suggestion`, `warning` or `error`; hides issues below it
- `max_issues` (optional): Return at most this many issues (the summary still counts all)

**Returns:**

- Formatted markdown with issues grouped by severity
- Detailed issue information (line, column, rule, message, suggestion)
- Summary statistics (errors, warnings, suggestions)
- Structured metadata for programmatic access

**Example usage in AI:**

> "Check the README.md file for style issues"

Issues include Vale's suggested fix (`action`) when the rule defines one, for
example substitution rules with `action: {name: replace}`. Vale only
reports actions for rules that declare them.

### `check_directory`

Lint every file Vale supports in a directory, recursively.

**Parameters:**

- `path` (required): Absolute or relative path to the directory
- `config_path`, `min_severity`, `max_issues` (optional): as for `check_file`

**Returns:** the same structure as `check_file`, with a `file` on each issue.

**Example usage in AI:**

> "Check everything in the docs folder, errors only"

### `list_rules`

List the rules (style checks) available in the active Vale config.

**Parameters:**

- `style` (optional): Only list rules from this style, such as `write-good`
- `max_rules` (optional): Return at most this many rules; the total is still reported
- `config_path` (optional): Path to a `.vale.ini` to use

**Returns:** each rule's name (`Style.Rule`, as shown in lint results),
level, check type, message and where it's enabled or disabled. Vale's
built-in `Vale` style (`Vale.Spelling`, `Vale.Terms` and so on) is listed
from Vale's documentation, marked built-in, since it has no rule files.
Rule YAML is read line by line (including `>` and `|` block values) rather
than with a full YAML parser.

**Example usage in AI:**

> "Which Vale rules are active for this project?"

### `explain_rule`

Show one rule's full YAML definition and where it's active.

**Parameters:**

- `rule` (required): Rule name in `Style.Rule` form, such as `write-good.Passive`
- `config_path` (optional): Path to a `.vale.ini` to use

**Example usage in AI:**

> "Why did Vale flag `write-good.Passive`, and how do I fix it?"

Built-in `Vale.*` rules come back with a description and a link instead of a
YAML definition.

### `check_text`

Lint AI-generated text against Vale style rules before it's written to a file or artifact.

**Parameters:**

- `text` (required): The text content to check with Vale
- `text_file_ext` (optional): The file extension to apply to the text.
    Used as the value to Vale's `--ext` argument.
    If not specified, the `--ext` argument is not used.
    The format for this value is an optional leading dot followed by letters and digits,
    such as: "md", ".md", "txt", ".txt", "rst", "adoc", "tex", "typ", or "docx"
- `config_path` (optional): The path to the config file to use.
    If not specified, `VALE_CONFIG_PATH` is used if set, otherwise Vale's own search.
- `min_severity`, `max_issues` (optional): as for `check_file`

**Returns:**

- A JSON object containing Vale's evaluation results.

**Example usage in AI:**

> "Check this text for style issues"

## Resources

| URI | Description |
| --- | --- |
| `vale://config` | The `.vale.ini` the server is using (`VALE_CONFIG_PATH` if set, otherwise found by Vale from the server's directory). Subject to `VALE_ALLOWED_ROOTS`. |

## Prompts

Clients that support MCP prompts (for example as slash commands) can offer:

| Prompt | Arguments | What it does |
| --- | --- | --- |
| `fix_style_issues` | `path`, optional `min_severity` | Lints a file, fixes the issues (using suggested fixes where available) and re-checks until clean. |
| `review_text` | `text`, optional `text_file_ext` | Checks text and returns a corrected version. |
| `explain_style_rule` | `rule` | Explains what a rule checks and why, with before and after examples. |

## Command-line options

```bash
vale-cli [options]

Options:
  --debug, --verbose, -v    Enable debug logging
  --help, -h                Show help message
  --version                 Show version number
```

## Configuration

You don't need to configure anything. The server uses, in order:

1. The `config_path` passed to a tool
2. `VALE_CONFIG_PATH`, only if you set it (it replaces Vale's search)
3. Vale's own search: upward from the checked file or folder, then the `.vale.ini` in your home directory or Vale's global config

### Example .vale.ini

```ini
StylesPath = styles
Packages = write-good, proselint

[*]
BasedOnStyles = write-good, proselint
```

For more information about Vale configuration, see the [Vale documentation](https://vale.sh/docs/topics/config/).

## Development

### Project structure

```
Vale-MCP/
├── src/
│   ├── index.ts         # Main MCP server
│   ├── vale-runner.ts   # Vale execution wrapper
│   ├── config.ts        # Configuration management
│   └── types.ts         # TypeScript type definitions
├── build/               # Compiled JavaScript (generated)
├── package.json         # Node.js package configuration
├── tsconfig.json        # TypeScript compiler configuration
└── readme.md           # This file
```

Plugin, extension and registry files are generated from `packaging/metadata.json`,
`package.json` and the built server. Don't edit them by hand: run
`npm run package` (`npm run package:check` fails if they're out of date).
Outstanding work is tracked in [ROADMAP.md](ROADMAP.md) and
[MARKETPLACES.md](MARKETPLACES.md).

### Building for development

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Watch for changes
npm run watch

# Run the server directly
npm start
```

### Linting

```bash
# TypeScript compilation check
npx tsc --noEmit

# Strict unused code check
npx tsc --noUnusedLocals --noUnusedParameters --noEmit
```

## Troubleshooting

### Vale not found

If you see errors about missing Vale installation:

**macOS:**

```bash
brew install vale
```

**Linux:**

```bash
sudo snap install vale
```

**Windows:**

```bash
choco install vale
# or
scoop install vale
```

### Missing styles directory (E100 errors)

If you see errors like "The path '/path/to/styles' does not exist":

1. Make sure you have a `.vale.ini` file in your project
2. Run the `vale_sync` tool through your AI assistant
3. Or manually run: `vale sync`

### Debug mode

Enable debug mode to see detailed logging:

```json
{
  "mcpServers": {
    "vale": {
      "command": "vale-cli",
      "args": ["--debug"]
    }
  }
}
```

Check the MCP server logs in your AI assistant for detailed information.

## Credits

Created by @chrischinchilla and @theletterf

## License

MIT License. Refer to the LICENSE file for details.
