# Release and marketplace checklist

Marketplace rules checked 2026-12-05. Re-check before submitting.
Tick boxes as you go and add notes under any item.

## Status

| Where | How it gets listed | Can start | Status |
| --- | --- | --- | --- |
| GitHub release (`.mcpb`) | Release workflow | After step 1 | Done (0.4.0) |
| MCP Registry | Release workflow | After step 1 | Listed (0.4.0) |
| Claude Code (own marketplace) | Already in the repo | After step 1 | Not tested |
| Claude plugin directory | Submit in portal | After steps 1 and 3 | Blocked |
| Gemini CLI / Antigravity | To be confirmed | Later | Postponed |
| Cursor marketplace | Submit form | After step 2 | Not started |
| Glama | Claim listing | Now | Not started |
| Smithery | Publish bundle | After step 2 | Rules unconfirmed |
| PulseMCP | Submissions paused | - | Waiting |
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

## 3. Prepare the Claude plugin

- [x] Add an icon: square PNG, 512-2048 px, under 2 MB, at
      `plugin/.claude-plugin/icon.png` (padded to 1024x1024). It may only be
      picked up on first submission.
- [x] Move the plugin to `plugin/` and pin the latest stable version.
      A pinned `npx` is still held for a reviewer.
- [x] README and licence in `plugin/`, describing what it runs, sends and fetches.
- [x] Update the marketplace `source` and the readme.
- [x] `claude plugin validate ./plugin --strict` passes (2026-12-11).
- [x] Install from a local marketplace: 3 commands and the server are listed.
- [ ] Try the three commands in Claude Code and Cowork.
- [ ] Merge, then make a new stable release: the `v0.4.0` tag has no `plugin/`.

## 4. Submit

### Claude Code (own marketplace, no review)

- [ ] `/plugin marketplace add ChrisChinchilla/Vale-MCP`, then
      `/plugin install vale-mcp@vale-mcp`.

### Claude plugin directory

[Publishing guide](https://claude.com/docs/directory/publish) ·
[checklist](https://claude.com/docs/plugins/pre-submission-checklist.md).
Needs a paid Claude plan. `.mcpb` files are no longer accepted here.

- [ ] Go to <https://claude.ai/directory/manage>, "Submit new", "Plugin bundle".
- [ ] Pick the repo, plugin folder and release tag, then validate.
- [ ] Fill in listing details, data handling and compliance (contact email).
- [ ] Submit and wait for review.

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
