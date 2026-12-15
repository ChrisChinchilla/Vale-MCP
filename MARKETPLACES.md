# Release and marketplace checklist

**Deprecated 2026-12-15:** Vale has a built-in MCP server (`vale mcp`). Stop
all submissions below; the deprecation steps are the last section.

Marketplace rules checked 2026-12-05. Re-check before submitting.
Tick boxes as you go and add notes under any item.

## Status

| Where | How it gets listed | Can start | Status |
| --- | --- | --- | --- |
| GitHub release (`.mcpb`) | Release workflow | After step 1 | Done (0.4.0) |
| MCP Registry | Release workflow | After step 1 | Listed (0.4.0) |
| Claude Code marketplace, Claude plugin directory | - | - | Removed, never released |
| Gemini CLI / Antigravity | To be confirmed | Later | Cancelled |
| Cursor marketplace | Submit form | After step 2 | Cancelled |
| Glama | Claim listing | Now | Check listing (see below) |
| Smithery | Publish bundle | After step 2 | Cancelled |
| PulseMCP | Submissions paused | - | Cancelled |
| Codex / ChatGPT directory | Approved partners only | - | Not open |

## 1. Merge the fixes

Done: the fixes are on `main` with both CI jobs green.

- [x] Commit the fixes on a new branch and open a PR.
- [x] CI green on both jobs. This is the first run of the Windows job.
- [x] Install the rebuilt `.mcpb` in Claude Desktop (remove the old one first),
      leave the config field empty and lint a file.
- [x] Merge.

## 2. Release

- [x] Prerelease `0.4.0-rc.1` (published 2026-12-05).
- [x] Check the GitHub release has the `.mcpb` and `SHA256SUMS`.
- [x] Download that `.mcpb` and install it.
- [x] Stable release `0.4.0` (2026-12-07).
- [x] Check the `registry` job passed (first real run) and the listing appears:
      `curl "https://registry.modelcontextprotocol.io/v0/servers?search=vale-mcp"`
- [x] Move the npm `next` tag: `npm dist-tag add vale-mcp@X.Y.Z next`.

## 4. Submit

### Gemini CLI / Antigravity (postponed 2026-12-11)

Gemini has split into several products, including Gemini CLI and Antigravity.
The readme says "coming soon" until this is understood.

- [ ] Work out which products to support and whether Antigravity needs its own
      packaging.
- [ ] Check `gemini extensions install https://github.com/ChrisChinchilla/Vale-MCP`.
- [ ] Add the topic: `gh repo edit --add-topic gemini-cli-extension`
      ([guide](https://geminicli.com/docs/extensions/releasing/), no form).
- [ ] After a few days, check <https://geminicli.com/extensions/>.
- [ ] Restore the install steps in `readme.md`.

### Cursor marketplace

[Plugin docs](https://docs.grok.com/build/agents-window/plugins) (where the
Cursor docs now redirect). Open source only, manual review.

- [ ] Test the plugin in Cursor.
- [ ] Submit the repo at <https://cursor.com/marketplace/publish>.

### Glama

- [ ] Sign in at <https://glama.ai> with GitHub, find the server and press
      "Claim". `glama.json` is already in the repo.

### Smithery

Third-party reports say local servers are published as a bundle. Smithery's
docs pages returned 404, so this is unconfirmed.

- [ ] Confirm the steps at <https://smithery.ai/new>.
- [ ] If confirmed, upload the `.mcpb` from the stable release
      (or `smithery mcp publish <file>.mcpb`).

### Others

- [ ] PulseMCP: [submissions paused](https://www.pulsemcp.com/submit); it points
      to the MCP Registry. Check the listing appears later.
- [ ] Optional: mcp.so and "awesome MCP" lists (rules not checked).
- Codex / ChatGPT directory: local servers are
  [limited to approved partners](https://developers.openai.com/plugins/deploy/desktop-only).
  The readme's manual Codex setup still works.

## Not yet verified

- [ ] Windows: server tests assume Unix paths and symlinks. Check whether native
      Windows clients need `cmd /c npx`.
- [ ] Claude Desktop finding a Homebrew `vale` on another Mac.
- [ ] Codex, Cursor and Zed config formats against the live apps.

## Deprecation (2026-12-15)

- [ ] Merge the deprecation PR and release it (npm readme and registry entry
      show the notice).
- [ ] `npm deprecate vale-mcp "Deprecated: Vale 3.31+ has a built-in MCP server. Run 'vale mcp' instead."`
      (all versions; needs an npm login).
- [ ] MCP Registry: set `io.github.ChrisChinchilla/vale-mcp` to `deprecated`.
- [ ] Edit the GitHub release notes of the latest release to say it is deprecated.
- [ ] Update the GitHub repository description.
- [ ] Glama already lists the repo (<https://glama.ai/mcp/servers/ChrisChinchilla/Vale-MCP>).
      Claim it, then remove it or leave it to follow the archived repo.
- [ ] Archive the GitHub repository (read-only; do last).
