# Release and marketplace checklist

Marketplace rules checked 2026-12-05. Re-check before submitting.
Tick boxes as you go and add notes under any item.

## Status

| Where | How it gets listed | Can start | Status |
| --- | --- | --- | --- |
| GitHub release (`.mcpb`) | Release workflow | After step 1 | Not started |
| MCP Registry | Release workflow | After step 1 | Not started |
| Claude Code (own marketplace) | Already in the repo | After step 1 | Not tested |
| Claude plugin directory | Submit in portal | After steps 1 and 3 | Blocked |
| Gemini CLI gallery | GitHub topic | After step 2 | Not started |
| Cursor marketplace | Submit form | After step 2 | Not started |
| Glama | Claim listing | Now | Not started |
| Smithery | Publish bundle | After step 2 | Rules unconfirmed |
| PulseMCP | Submissions paused | - | Waiting |
| Codex / ChatGPT directory | Approved partners only | - | Not open |

## 1. Merge the fixes (do this first)

PR #51 merged only the first packaging commit. The later fixes are not on
`main` yet. Until they are, `main` has the bug where a blank config setting
reports no issues in the `.mcpb`, so don't cut a release.

- [ ] Commit the fixes on a new branch and open a PR.
- [ ] CI green on both jobs. This is the first run of the Windows job.
- [ ] Install the rebuilt `.mcpb` in Claude Desktop (remove the old one first),
      leave the config field empty and lint a file.
- [ ] Merge.

## 2. Release

- [ ] Prerelease, such as `0.4.0-rc.1` (`prerelease` skill).
- [ ] Check the GitHub release has the `.mcpb` and `SHA256SUMS`.
- [ ] Download that `.mcpb` and install it.
- [ ] Stable release (`release` skill).
- [ ] Check the `registry` job passed (first real run) and the listing appears:
      `curl "https://registry.modelcontextprotocol.io/v0/servers?search=vale-mcp"`
- [ ] Check `gemini extensions install https://github.com/ChrisChinchilla/Vale-MCP`.
- [ ] Move the npm `next` tag: `npm dist-tag add vale-mcp@X.Y.Z next`.

## 3. Prepare the Claude plugin

- [ ] Add an icon: square PNG, 512-2048 px, under 2 MB, at
      `.claude-plugin/icon.png`. It may only be picked up on first submission.
- [ ] Pin the server version. The directory blocks `vale-mcp@latest`.
      Suggested: move the plugin to a `plugin/` folder and pin the latest stable
      version in the generator. This changes the "plugins use latest" decision
      in `.claude/history.md`. A pinned `npx` is still held for a reviewer.
- [ ] Give the plugin folder a README (40+ words) and a license.
- [ ] In that README, describe everything the plugin runs, sends or fetches
      (the `npx` download, `vale sync` downloads).
- [ ] Update the marketplace `source` and the readme to match the new folder.
- [ ] `claude plugin validate ./plugin --strict` passes. (At the repo root it
      fails because of `CLAUDE.md`.)
- [ ] Install it in Claude Code and try the three commands. Try Cowork too.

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

### Gemini CLI gallery

[Guide](https://geminicli.com/docs/extensions/releasing/). No form.

- [ ] Add the topic: `gh repo edit --add-topic gemini-cli-extension`
- [ ] After a few days, check <https://geminicli.com/extensions/>.
- [ ] The docs say Antigravity CLI replaced Gemini CLI for some users. Check
      whether it needs its own packaging.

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
