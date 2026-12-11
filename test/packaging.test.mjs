// Distribution manifests are generated from package.json + the built server; make sure
// they are up to date and follow the registry and plugin rules.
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

test("registry name matches package.json mcpName", () => {
  assert.equal(read("server.json").name, pkg.mcpName);
  assert.ok(read("server.json").description.length <= 100, "registry description max is 100 chars");
});

test("plugins launch the published npm package", () => {
  const s = read("mcp.json").mcpServers.vale;
  assert.equal(s.command, "npx");
  assert.ok(s.args.includes(`${pkg.name}@latest`));
  assert.deepEqual(read("gemini-extension.json").mcpServers, read("mcp.json").mcpServers);
});

test("Claude plugin pins a stable server version", () => {
  const pinned = read("plugin/.claude-plugin/plugin.json").version;
  assert.ok(!pinned.includes("-"), "must not pin a prerelease");
  assert.deepEqual(read("plugin/mcp.json").mcpServers.vale.args, ["-y", `${pkg.name}@${pinned}`]);
  assert.equal(read(".claude-plugin/marketplace.json").plugins[0].source, "./plugin");
});
