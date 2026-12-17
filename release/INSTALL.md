# Install Daily Report Assistant with Claude

This archive is a prebuilt release. Do not rebuild, rewrite, or regenerate the application.

## Requirements

- A Claude Code session signed in with a claude.ai account and able to publish Artifacts. Current official requirements are documented at <https://code.claude.com/docs/en/artifacts#availability>.
- Jira (Atlassian) and Slack connectors available to that account.
- Artifact connector calls enabled by the organization administrator, where applicable.

If this Claude environment has no Artifact publication tool, stop. Explain that the user needs a supported, signed-in Claude Code environment with Artifacts enabled. Do not claim that installation succeeded and do not substitute a locally hosted page.

## Install a new private copy

1. Verify the downloaded ZIP against the matching line in the separately downloaded `SHA256SUMS` release asset.
2. Extract the ZIP and read `version.json`. Confirm its `release` matches the requested GitHub Release tag.
3. Confirm the package contains `index.html`, every referenced file under `src/`, `capabilities.json`, this file, and `version.json`.
4. Publish the prebuilt `index.html` and `src/` application files as a new **private** Claude Artifact titled **Daily Report Assistant**. `index.html` is the entry point. Do not publish this instruction file, `version.json`, or `capabilities.json` as application files unless the Artifact tool requires them as publication metadata.
5. Declare the complete capability object from `capabilities.json`. The Jira connector display name can differ by account; if `Atlassian MCP` is not the available Jira connector name, use the exact available display name without changing the tool list. Do the same for Slack if necessary.
6. Return the private Artifact link. Do not share it or make it public.
7. Ask the user to open the link and personally approve Jira and Slack access. Claude must not enter credentials or claim to approve connector consent for the user.
8. If Claude Desktop offers **Install as an app**, tell the user they may select it. This is optional and is not available on every surface.

The user must perform connector authorization. Never click **Submit to thread** or post a report during installation.

## What is verified

- Repository verification on 2026-12-17 observed Claude Code desktop publishing the complete multi-file build as a private Artifact, accepting the core Jira and Slack capabilities, and opening the page to the connector consent prompt. The newly explicit `executeRead` gateway capability for the optional full Jira list remains unverified against a live connector.
- Anthropic documents that Artifacts are static pages, start private, can call a viewer's own connectors after consent, and require a supported signed-in Claude Code environment.

Not verified: unattended installation in every Claude surface, connector authorization on another account, end-to-end publication from this release archive, or native **Install as an app**. Stop and report the exact limitation if any required action is unavailable.

## Update an existing copy

If the user supplies an Artifact URL they own or can edit, ask Claude to update that Artifact from the new package while preserving its URL. Anthropic documents in-place updates from an Artifact URL, but preservation of this application's personal stored settings across a packaged update has not been independently verified. If no editable URL is supplied, publish a new private Artifact; it receives a new URL and its settings do not automatically migrate.

Connector-backed Artifacts do not provide working live connector sections to public-link viewers who are signed out or outside the publisher's organization. Each organization should publish its own copy or share a copy only within a supported organization boundary.
