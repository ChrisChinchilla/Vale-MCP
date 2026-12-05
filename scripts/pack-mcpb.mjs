#!/usr/bin/env node
// Builds dist/vale-mcp-<version>.mcpb for Claude Desktop (one-click install).
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: "inherit" });
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

run(process.execPath, [path.join(root, "scripts", "build-packages.mjs"), "--mcpb"]);
const stage = path.join(root, "dist", "mcpb");
run(npm, ["ci", "--omit=dev", "--ignore-scripts"], stage);
const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
const out = path.join(root, "dist", `vale-mcp-${version}.mcpb`);
run(npx, ["--yes", "@anthropic-ai/mcpb", "validate", path.join(stage, "manifest.json")]);
run(npx, ["--yes", "@anthropic-ai/mcpb", "pack", stage, out]);
console.log(`Created ${path.relative(root, out)}`);
