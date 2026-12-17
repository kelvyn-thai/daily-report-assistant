# Product scope

**Tagline:** Your standup. Your rules.

Daily Report Assistant is an open-source, personal productivity application built natively for Claude. It turns your own Jira activity into a standup message and posts it to your own Slack thread after you review and confirm it.

## Principles

1. Personal ownership: your connectors, your settings, your message.
2. Manual review and submission by default.
3. Minimal setup: connectors plus one channel choice.
4. No additional infrastructure and no additional API tokens.
5. Native Claude distribution (artifact link, optional desktop install).
6. Open-source code.
7. Simple, compact, polished UI.

## Out of scope

Manager dashboards. Team analytics. Surveys and mood tracking. Team-wide reporting. Additional data sources. Complex rich-text editors. A standalone backend.

## Optional, not blocking the first public release

Scheduling. The page does not schedule anything itself: it builds a setup prompt that you run in the Claude desktop app. It only prepares a draft; you review and post it yourself. Automatic submission is planned for v1.1, after unattended duplicate detection and scheduling are verified.

## Distribution, stated honestly

Current platform limitation, not a permanent requirement; the long-term goal is use by anyone with a compatible Claude account.

Connector calls run only for viewers inside the publisher's organization (see [distribution-verification.md](distribution-verification.md); documented, outside-organization test still owed). One shared link therefore serves one organization; any other organization publishes its own copy from a release ([publish-your-own-copy.md](publish-your-own-copy.md)). A single public link or QR for strangers to use with their own Jira and Slack is not supported.
