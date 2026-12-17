# Publish your own copy (one person per organization, once)

Because Claude runs connector calls only for viewers inside the publisher's organization (see [distribution-verification.md](distribution-verification.md)), each organization, team or individual publishes one copy and shares that link internally. End users then only click a link.

## What you need

- A supported Claude Code environment signed in with a claude.ai account and able to publish Artifacts. See [Anthropic's availability requirements](https://code.claude.com/docs/en/artifacts#availability).
- Artifact connector calls enabled for your organization, where applicable.
- The versioned release ZIP and `SHA256SUMS` from GitHub Releases. Git, Node.js and npm are not required.

## Steps

1. Download the versioned release ZIP and `SHA256SUMS`, verify the checksum, and unzip it. Read the included `INSTALL.md` and confirm `version.json` matches the GitHub Release tag.
2. In Claude Code, give it this one-time request (the publisher only, not end users):

   > Publish the prebuilt `index.html` and every file under `src/` as a new private Artifact titled "Daily Report Assistant", with `index.html` as the entry. Declare the complete capabilities from `capabilities.json`. Do not rebuild, rewrite, regenerate, or share it.

   Or paste the single ready-made release prompt from the README (Quick Start), which downloads and verifies the prebuilt package.

3. Declaration to use. `server` must equal the display name of the connector in your organization; change it if yours differs:

```json
{
  "db": {},
  "user": {},
  "desktop": {},
  "mcp": {
    "servers": [
      { "server": "Atlassian MCP", "tools": ["getAccessibleAtlassianResources", "searchJiraIssuesUsingJql", "executeRead"] },
      { "server": "Slack", "tools": ["slack_read_user_profile", "slack_read_channel", "slack_read_thread", "slack_list_user_channels", "slack_search_users", "slack_send_message"] }
    ]
  }
}
```

4. Open the artifact yourself and run through [install-and-usage.md](install-and-usage.md) once.
5. Share it from its page on claude.ai with the people in your organization as **Viewer** (use Contributor only if private settings fail to save; see the verification notes). Never give Editor rights: Editors can publish different code that runs with each viewer's permissions.
6. After each new release, update the existing editable Artifact from the new prebuilt package if keeping its URL matters. Anthropic documents in-place updates from an Artifact URL; preservation of this app's personal settings across that update remains unverified. Publishing a new copy creates a new URL and settings do not migrate automatically.

The ZIP is a transport package for Claude, not an official Anthropic import format. Current public documentation describes Artifacts as static HTML pages and does not define a ZIP manifest. This package keeps the exact multi-file build layout that was successfully observed in Claude Code desktop on 2026-12-17, plus installation and capability metadata.

The core Jira and Slack declaration was accepted in that observed test. `executeRead` is additionally required by the optional **Load the full list from Jira** action and is now declared, but that gateway call has not been verified against a live connector. If the available Atlassian connector does not expose it, report that limitation; do not remove the other declared tools or claim the optional action works.

## Troubleshooting a new copy

- Publishing needs `index.html` and every file under `src/`, not only `index.html`: the page loads its scripts by relative path. Do not publish only the transport metadata files.
- Declare the capabilities **after** the first publish. Declaring replaces the whole list, so always send the full JSON above.
- If the page opens but asks for connector access, that is expected: click **Allow** (only you can; Claude cannot do it for you).
- `server` must match the connector's display name in your Claude account (for example `Atlassian MCP`, `Slack`). A different name means the connector call is refused: edit the JSON and declare again.

## Why not one global link

Public links are not offered for artifacts that call connectors, and outside viewers do not get connector access. A public copy would load but could not read Jira or post to Slack.
