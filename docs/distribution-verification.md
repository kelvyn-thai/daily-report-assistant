# Distribution verification: who can open, install and use the app

Date of research: 2026-12-17. Evidence levels: **DOCUMENTED** (official text read), **OBSERVED** (seen on a live artifact), **UNVERIFIED** (not tested).

## Question

Can people outside the publishing organization open the artifact, install it, connect their own Jira and Slack connectors, and use their own storage?

## Answer in one paragraph

**Open and read: yes, where sharing allows it. Use connectors: documented as no.** Claude's docs say connector calls "don't run" for a viewer who opens a public link without signing in, or who is outside the publisher's organization, and the capability reference says outside viewers get `null` for `mcp`. This app needs connectors to do anything, so one shared link works for the publisher's own organization only. Other organizations publish their own copy ([publish-your-own-copy.md](publish-your-own-copy.md)). This is documented, not tested from an outside account.

## Evidence

| # | Claim | Level | Source |
|---|---|---|---|
| 1 | New artifacts are private to the owner; sharing is done by the owner on claude.ai | DOCUMENTED | claude-artifacts `guide` (pages) |
| 2 | Sharing options: only me; anyone with the link (Free for docs/slides/sheets only, Pro, Max, Ultra, Team, Enterprise); organization (Team, Enterprise); invite by email (Pro and up) | DOCUMENTED | support.claude.com/en/articles/9547008-share-artifacts |
| 3 | On Team and Enterprise, "anyone with the link" and outside invitations depend on admin settings (External sharing, Email invitations outside the organization); up to 50 outside invitees per artifact | DOCUMENTED | same |
| 4 | Connector-backed artifacts run each call with the **viewer's** connection, not the publisher's; the page never sees credentials; first call needs the viewer's approval | DOCUMENTED | same; code.claude.com/docs/en/artifacts |
| 5 | Connector calls do not run for a public-link viewer who is not signed in, or from outside the organization; the page shows without its live parts | DOCUMENTED | code.claude.com/docs/en/artifacts |
| 6 | `mcp` capability: "outside viewers get `null`" | DOCUMENTED | `describe_capabilities mcp`, runtime contract 0.2.110 |
| 7 | Admins can disable artifact connector calls for the organization | DOCUMENTED | support article, admin section |
| 8 | Storage: `data/users/<id>/` is private per person, even from the owner; "outsiders with the link" never write shared docs | DOCUMENTED | `describe_capabilities db` |
| 9 | Whether an outside **invited** guest can write their own private path | UNVERIFIED | not stated |
| 10 | Install as app: the `desktop` capability lets the Claude desktop app offer installation; elsewhere only `install.state()` and `install.request()` exist; the page shows a button when state is `available` | DOCUMENTED (capability reference) | `describe_capabilities desktop`. The two public docs pages read did not mention installation. |
| 11 | The install button actually appears and works for any given user | UNVERIFIED | needs the desktop app |
| 12 | Inside the publishing organization: shared artifact opens, uses own connectors and own private config | Owner path OBSERVED earlier on the private preview; colleague path UNVERIFIED | internal pilot plan, not carried into this repo |
| 13 | Public artifacts of another organization cannot be edited without invitation; legacy "Share and copy link" links do not open outside the organization | DOCUMENTED | guide; support article |

## Earlier source-build Install-with-Claude test

Run 2026-12-17 in the Claude Code desktop app, one account, in a scratch folder, following the README prompt step by step against the public repository's `main` at 62165ab (before the dark-theme change).

This records the earlier clone-and-build prompt. The current README uses a checksum-verified prebuilt GitHub Release instead. End-to-end publication from that release package has not yet been tested and is explicitly marked unverified.

| Step | Result |
|---|---|
| `git clone` of the public repo | worked |
| `npm test`, `npm run build` (Node 20+, no `npm install`) | worked; 104 tests passed; `dist/` = `index.html` plus 18 files under `src/` |
| Create a private artifact from the `dist/` files | worked (19 files published, read access "owner") |
| Declare `db`, `user`, `desktop`, `mcp` with the JSON in this repo | worked; the connector names `Atlassian MCP` and `Slack` were accepted |
| Open the artifact in a signed-in browser | page loaded and showed the Slack connector-access prompt (Allow / Deny) |
| Click Allow, see both connector dots green, generate a report | **not verified** (approving access is the user's action; no Jira or Slack data was read or posted) |
| Environments other than the Claude Code desktop app, other plans, other accounts | **not verified** |

The test artifact was private and titled as an install test; delete it from claude.ai when done.

## Conclusions

The per-organization rule below is a **current platform limitation**, not a product requirement. The goal remains an app anyone with a compatible Claude account can use; if the platform later runs connectors for outside viewers, one link can serve everyone. The owner is arranging the outside-account test.

1. **Channel 2 (Claude link) = per organization.** Publish once per organization or per individual, share inside. Works without cloning for end users; the publisher does the one-time steps.
2. A single public QR or link that lets strangers use their own Jira and Slack is **not supported** by the documented platform rules. Do not promise it.
3. A public link can still be useful as a read-only landing page, but this app's page would show "connectors not available" there. Not recommended.
4. Install as app is an optional extra for desktop users.

## Minimal test for the owner (about 10 minutes, needs one account outside the organization)

Use a second Claude account that belongs to no shared organization (a personal Pro account is ideal) with Jira and Slack connectors enabled. Do this before publishing any claim.

1. Share a **test copy** (not a link meant for release) with that account's email as Viewer. Do not use the public-link option.
2. In the outside account: open the link. Record: opens (yes/no), connector consent prompt appears (yes/no), the page's status line text.
3. Click through: Settings, pick a channel, Save. Record: save works (yes/no), error text.
4. Reload. Record: settings persist (yes/no).
5. Generate from Jira. Record: runs against **their** Jira (yes/no).
6. Desktop app only: is "Install as an app" shown (yes/no)?
7. From the owner account, read `data/users/<outside id>/config` is not possible; confirm instead that the outside user's settings do not appear for you.

Expected from the docs: step 2 shows the page but without connectors. Any "yes" in steps 3 to 5 would be new information; send the notes and this document will be corrected.
