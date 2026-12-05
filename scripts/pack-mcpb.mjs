#!/usr/bin/env node
// Builds dist/vale-mcp-<version>.mcpb for Claude Desktop (one-click install).
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: "inherit" });
// Windows can't execFile npm.cmd without a shell, so run npm's own JS entry point with node
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error("Run this with: npm run package:mcpb");
const npm = (args, cwd) => run(process.execPath, [npmCli, ...args], cwd);
const mcpb = (...args) => npm(["exec", "--yes", "--", "@anthropic-ai/mcpb@2.1.2", ...args]);

run(process.execPath, [path.join(root, "scripts", "build-packages.mjs"), "--mcpb"]);
const stage = path.join(root, "dist", "mcpb");
npm(["ci", "--omit=dev", "--ignore-scripts"], stage);
const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
const out = path.join(root, "dist", `vale-mcp-${version}.mcpb`);
mcpb("validate", path.join(stage, "manifest.json"));
mcpb("pack", stage, out);
console.log(`Created ${path.relative(root, out)}`);
