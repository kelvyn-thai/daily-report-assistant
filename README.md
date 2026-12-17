<p align="center"><img src="assets/logo.svg" width="96" alt="Daily Report Assistant logo"></p>

# Daily Report Assistant

**Your standup. Your rules.**

An open-source, personal productivity app built natively for Claude. It drafts your daily standup from your own Jira work and posts it to your Slack thread only when you say so. It is not a team management platform and does not compete with standup SaaS on feature count.

> **Status: release candidate, licence pending.** The MIT licence in this repo is a proposal until the owner confirms. See [LICENSE](LICENSE).

![Report ready](assets/screenshots/02-report-ready.png)
*Screenshots use synthetic sample data only.*

## Principles

Personal ownership · manual review and submission by default · minimal setup · no extra infrastructure · no extra API tokens · native Claude distribution · open-source code · a simple, compact, polished UI. Scope details: [docs/product-scope.md](docs/product-scope.md).

**Out of scope:** manager dashboards, team analytics, surveys and mood tracking, team-wide reporting, additional data sources, rich-text editors, a standalone backend. Scheduling is an optional later enhancement and does not gate the first release.

## Use it (no coding)

You need a Claude account with the **Jira (Atlassian)** and **Slack** connectors turned on.

1. Open the app link from the person who published it for your organization, or [publish your own copy in about five minutes](docs/publish-your-own-copy.md).
2. Optional: click **Install as an app** (shown only in the Claude desktop app).
3. First run: pick your Slack channel on the Daily report tab (settings save automatically).
4. **Generate from Jira**, edit the text, then **Submit to thread** and **Confirm post**. The page checks the thread for a duplicate by itself and again right before posting.

Nothing is posted until you confirm. Full walkthrough: [docs/install-and-usage.md](docs/install-and-usage.md).

### Who can open it?

Connector calls run with the viewer's own account, and Claude does **not** run connector calls for people outside the publisher's organization or for anonymous public-link viewers. So one shared link serves one organization. Another organization publishes its own copy from this repo's release. Evidence and the test still owed: [docs/distribution-verification.md](docs/distribution-verification.md).

## What you can configure (Settings, per user, private)

Slack channel · reminder keyword · Jira issue types, categories and statuses · optional To Do suggestions and optional stream-filter regex · greeting · the three section labels · default Blocker text · timezone · language and theme. Defaults are neutral: all issue types, nothing excluded, no stream filter. Optional automatic reporting is off by default.

## Author and licence

By Kelvyn Thai: [GitHub](https://github.com/kelvyn-thai) · [dev.to](https://dev.to/kelvynthai) · [LinkedIn](https://www.linkedin.com/in/kelvyn-thai-822a52171/). Proposed licence: MIT (holder proposed as Kelvyn Thai), not final until the author gives the final release confirmation (see docs/publishing-checklist.md).

## Build and test (developers)

Requires Node 20+, no dependencies.

```bash
npm test          # 100 unit tests (node --test)
npm run build     # reproducible build into dist/
npm run demo      # run the built app on localhost with synthetic data, no network
```

Architecture: [docs/architecture.md](docs/architecture.md). Privacy and security: [docs/privacy-and-security.md](docs/privacy-and-security.md). Contributing: [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md).
