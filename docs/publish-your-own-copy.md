# Publish your own copy (one person per organization, once)

Because Claude runs connector calls only for viewers inside the publisher's organization (see [distribution-verification.md](distribution-verification.md)), each organization, team or individual publishes one copy and shares that link internally. End users then only click a link.

## What you need

- A Claude plan that can publish artifacts, with the artifact connectors setting enabled for your organization (admin: Organization settings, Capabilities).
- Claude Code (desktop app or CLI) with the artifacts tools, or any other way to publish an artifact from files.
- This repo's `dist/` folder from `npm run build`, or the release zip.

## Steps

1. `npm run build` (or unzip the release). Result: `dist/index.html` plus `dist/src/**/*.js`.
2. In Claude Code, give it this one-time request (the publisher only, not end users):

   > Publish every file in `dist/` (including the `src/` folder) as a new private artifact titled "Daily Report Assistant", with `index.html` as the entry. Then declare the capabilities with the exact JSON from step 3 of docs/publish-your-own-copy.md. Do not share it with anyone.

   Or paste the single ready-made prompt from the README (Quick Start), which also clones, tests and builds.

3. Declaration to use. `server` must equal the display name of the connector in your organization; change it if yours differs:

```json
{
  "db": {},
  "user": {},
  "desktop": {},
  "mcp": {
    "servers": [
      { "server": "Atlassian MCP", "tools": ["getAccessibleAtlassianResources", "searchJiraIssuesUsingJql"] },
      { "server": "Slack", "tools": ["slack_read_user_profile", "slack_read_channel", "slack_read_thread", "slack_list_user_channels", "slack_search_users", "slack_send_message"] }
    ]
  }
}
```

4. Open the artifact yourself and run through [install-and-usage.md](install-and-usage.md) once.
5. Share it from its page on claude.ai with the people in your organization as **Viewer** (use Contributor only if private settings fail to save; see the verification notes). Never give Editor rights: Editors can publish different code that runs with each viewer's permissions.
6. After each new release, publish the new build and move the shared version forward in the share menu.

## Troubleshooting a new copy

- Publishing needs every file of `dist/`, not only `index.html`: the page loads its scripts from `src/` by relative path.
- Declare the capabilities **after** the first publish. Declaring replaces the whole list, so always send the full JSON above.
- If the page opens but asks for connector access, that is expected: click **Allow** (only you can; Claude cannot do it for you).
- `server` must match the connector's display name in your Claude account (for example `Atlassian MCP`, `Slack`). A different name means the connector call is refused: edit the JSON and declare again.

## Why not one global link

Public links are not offered for artifacts that call connectors, and outside viewers do not get connector access. A public copy would load but could not read Jira or post to Slack.
