// Distribution manifests are generated from package.json + the built server; make sure
// they exist, agree on the version, and list exactly what the server exposes.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));
const pkg = read("package.json");

test("generated packaging files are up to date", () => {
  execFileSync(process.execPath, [path.join(root, "scripts", "build-packages.mjs"), "--check"], { stdio: "pipe" });
});

test("every manifest carries the package.json version", () => {
  for (const f of [".claude-plugin/plugin.json", ".codex-plugin/plugin.json", ".cursor-plugin/plugin.json", "gemini-extension.json", "server.json"]) {
    assert.equal(read(f).version, pkg.version, f);
  }
  assert.equal(read("server.json").packages[0].version, pkg.version);
  assert.equal(read(".claude-plugin/marketplace.json").plugins[0].version, pkg.version);
});

test("registry name matches package.json mcpName", () => {
  assert.equal(read("server.json").name, pkg.mcpName);
  assert.ok(read("server.json").description.length <= 100, "registry description max is 100 chars");
});

test("plugins launch the published npm package", () => {
  for (const f of [".mcp.json", "mcp.json"]) {
    const s = read(f).mcpServers.vale;
    assert.equal(s.command, "npx");
    assert.ok(s.args.includes(`${pkg.name}@latest`), f);
  }
  assert.deepEqual(read("gemini-extension.json").mcpServers, read(".mcp.json").mcpServers);
});

test("each server prompt has a slash command file", () => {
  for (const name of ["fix-style-issues", "review-text", "explain-style-rule"]) {
    const body = fs.readFileSync(path.join(root, "commands", `${name}.md`), "utf8");
    assert.match(body, /^---\ndescription: /);
    assert.match(body, /\$ARGUMENTS/);
  }
});
