<p align="center"><img src="assets/logo.svg" width="96" alt="Daily Report Assistant logo"></p>

# Daily Report Assistant

**Your standup. Your rules.**

A Claude Artifact app that drafts your daily standup from your own Jira work, lets you edit it, and posts it to your Slack daily-report thread only when you click Submit.

[![License: MIT](https://img.shields.io/github/license/kelvyn-thai/daily-report-assistant)](LICENSE)
[![Release](https://img.shields.io/github/v/tag/kelvyn-thai/daily-report-assistant?label=release)](https://github.com/kelvyn-thai/daily-report-assistant/tags)

![Daily Report Assistant: a generated Yesterday, Today and Blocker report, with Jira and Slack shown as connected in the header](assets/screenshots/02-generate.webp)

*All screenshots use synthetic sample data.*

## Features

- Builds **Yesterday / Today / Blocker** from your own Jira items (the Settings button "Use suggested" limits it to Tasks and Sub-tasks).
- You edit the text in a plain box. What you see is exactly what is posted.
- Checks the Slack thread for a reply from you **before** posting, so you never post twice.
- Nothing is sent until you click **Submit** and then **Confirm post**.
- Pick any report date, so you can catch up on a missed day.
- Your own Jira and Slack accounts, via Claude connectors. No API tokens, no server, no one else sees your settings.
- English and Vietnamese, Light / Dark / System themes (default Dark).
- Optional: prepare a draft on a schedule (it never posts by itself).

## Prerequisites

| You need | Why |
|---|---|
| A supported, signed-in **Claude Code** environment with Artifacts enabled | Claude publishes the prebuilt app as your private Artifact. |
| **Jira (Atlassian)** and **Slack** connectors available in Claude | The app reads your Jira and posts as you in Slack after you authorize it. |
| Artifact connector calls allowed by your organization, where applicable | An administrator can disable connector-backed Artifacts. |

You do **not** need Git, Node.js, npm, or a terminal build. Not sure whether your Claude environment can publish Artifacts or use connectors? See [Claude's current Artifact availability requirements](https://code.claude.com/docs/en/artifacts#availability) or ask your Claude administrator.

## Quick Start — Install with Claude

Open a supported Claude Code session and paste this one prompt:

```text
Install the latest stable release of Daily Report Assistant from https://github.com/kelvyn-thai/daily-report-assistant using its prebuilt application package. Locate the latest non-prerelease GitHub Release; download its daily-report-assistant-vX.Y.Z.zip and SHA256SUMS assets; verify the ZIP checksum; extract it; read INSTALL.md; and follow it exactly. Publish the included prebuilt application as a new private Claude Artifact and declare the capabilities in capabilities.json. Do not clone the repository, install dependencies, build, rewrite, regenerate, or "improve" the application. If this environment cannot publish Artifacts or any required step is unavailable, stop and explain which supported Claude environment or user action is required—do not claim success. Return the private Artifact link, then guide me through personally authorizing Jira and Slack and, where offered, using Install as app. Never share the Artifact, enter credentials, click Submit to thread, or post to Slack for me.
```

**What to expect:** Claude verifies and publishes the already-built release, then returns a private link. You open it, authorize the connectors yourself, pick your channel, and click **Generate from Jira**.

The ZIP is a verified transport package, not an Anthropic-defined import format. `INSTALL.md` tells Claude which packaged files form the Artifact. Details: [publication guide](docs/publish-your-own-copy.md) and [distribution verification](docs/distribution-verification.md).

**Verification status:**

- Observed on 2026-12-17 in Claude Code desktop with one account: publishing the full 19-file build as a private Artifact, declaring Jira and Slack capabilities, and opening the page to its connector-access prompt.
- Officially documented: supported Claude Code environments can publish private static Artifacts; connector calls use each viewer's account after consent.
- Not yet verified: the full prompt against a GitHub Release asset, other accounts and surfaces, native **Install as app**, or a complete real Jira-to-Slack report. Installation must report failure honestly if publication is unavailable.

### Install a specific release

Replace “latest stable release” in the prompt with an exact tag, for example: `Install release v1.0.6 ...`. Claude must download assets from that exact release and confirm `version.json` matches the tag.

### Update to a newer release

Give Claude the newer version prompt **and the existing Artifact URL** and ask it to update that editable Artifact from the prebuilt package. Anthropic documents that Artifact updates can retain the same URL. Preservation of Daily Report Assistant's personal stored settings across this packaged update has not been independently verified. Without an owned/editable Artifact URL, Claude creates a new private Artifact with a new URL; personal settings do not automatically migrate.

### Sharing boundary

A connector-backed Artifact can use each viewer's own Jira and Slack inside the publisher's organization. Anthropic documents that live connector sections do not work for signed-out public-link viewers or viewers outside the publisher's organization. Publish one copy per organization and do not promise cross-organization connector access.

## How to Use

**Step 1. Connect Jira and Slack.** Turn both connectors on in Claude settings, open the app, allow access. Two dots by the title show the state: grey = not used yet, green = working, "needs reconnect" = reconnect it in Claude settings.

**Step 2. Pick your Slack channel and report date.** Choose the channel that has your team's daily reminder. It saves automatically. The date defaults to today.

![First run: the Slack channel menu, the report date and the Generate from Jira button](assets/screenshots/01-connect-and-channel.webp)

**Step 3. Generate from Jira.** Click **Generate from Jira**. Yesterday is what you moved to Done; Today is your top one or two To Do or In Progress items in your current sprint.

![A generated report in the editor, with the Jira evidence panel beside it and the thread line above Submit to thread](assets/screenshots/02-generate.webp)

**Step 4. Review and edit.** Change anything in the box. **Jira evidence** lists the tickets behind each line.

![The report edited by hand, with the Jira evidence table open](assets/screenshots/03-edit-report.webp)

**Step 5. Check for a duplicate and submit.** The page checks the Slack thread by itself. Green means you can post. Click **Submit to thread**, then **Confirm post**.

![Submit asks to confirm the exact text before posting](assets/screenshots/04-check-and-submit.webp)

If you already replied, it says so and posts nothing:

![Status line: You already replied in the thread. Nothing will be posted.](assets/screenshots/05-duplicate-detected.webp)

**Step 6. Customize.** Open **Settings**. Everything saves as you type and is private to you.

![Settings: Preferences and Advanced settings with multi-select menus](assets/screenshots/06-settings.webp)

## Customization

Open **Settings**. Basic options are under **Preferences**, Jira rules under **Advanced settings**.

| What | Where | Default |
|---|---|---|
| Slack channel, report date | Daily report tab | none chosen, today |
| Greeting, the three section titles, default Blocker text | Preferences | `Daily update`, Yesterday / Today / Blocker, `None` |
| Language (English, Vietnamese) | Preferences | English |
| Theme: **System**, **Light** or **Dark** | Preferences | Dark |
| Timezone | Preferences | your browser's |
| Issue types | Advanced | all types |
| Yesterday: items I moved to (categories) | Advanced | Done |
| Today: categories; also include these statuses; leave these statuses out | Advanced | To Do and In Progress; none; none |
| Today: task limit (1 or 2); sort by priority or created date; direction | Advanced | 2; priority; highest first |
| To Do fallback: suggest To Do items when nothing is in progress (on/off, how many, which statuses) | Advanced | on, 2, any To Do status |
| Sprint for Today and To Do | Advanced | your current sprint |
| Slack reminder keyword | Advanced | `DAILY REPORT` |
| Scheduled draft | Daily report tab | off |

**Multi-select menus.** Click a menu to tick several values, click a chip's × to remove one, use **Select all** / **Clear all**. Choices come from your recent Jira issues. If yours is missing, type it and choose **Add "..." as custom value** (marked "Custom value, not in your Jira list"); **Load the full list from Jira** fetches more. An empty menu means "everything" for issue types and To Do statuses, and "none" for the Today include/exclude lists. If a status is both included and left out, leaving out wins and the page warns you.

**Optional schedule.** Under **Scheduled draft** the page builds a prompt you paste into the Claude desktop app, which then prepares a draft each working day. It never posts. Details and all rules: [docs/install-and-usage.md](docs/install-and-usage.md).

## Troubleshooting

| Problem | What to do |
|---|---|
| Jira or Slack **not connected** ("Connect Jira and Slack in Claude settings…", or "needs reconnect") | Claude settings, Connectors: turn it on or reconnect it, then reload the page. |
| **Permission denied** or a connector "needs your approval" / "was not allowed for this app" | Click the button again and choose **Allow** when Claude asks. If it says "not available to you here", your admin has blocked it. |
| Page says "This app needs connectors, storage and your identity…" | You opened it somewhere it cannot run (plain browser, public link, another organization). Open your own copy's Claude link while signed in. |
| **No Jira tasks found** ("Nothing found in Jira for…") | Check the report date, and **Issue types** and categories in Settings, Advanced. The app only reads items assigned to you. Or type your lines by hand. |
| **Wrong sprint or status** | Settings, Advanced: Sprint is the current active sprint unless you type another name; check "Today: categories", "also include" and "leave out". The "What Jira is asked" box shows the exact rules in use. |
| **Slack reminder thread not found** (`No "DAILY REPORT" message found in…`) | Check the channel, the date (the reminder must exist that day in your timezone) and the keyword in Settings, Advanced. Nothing is posted meanwhile. |
| **Duplicate report detected** ("You already replied…") | By design: nothing is posted. Look at the thread; to reply anyway, do it in Slack. "Could not prove you have not replied…" means the check could not be completed; read the reason shown and click **Check again**. |
| **Settings not saved** ("Not saved: …") | Reload and try again. If it keeps failing, your sharing role may block private storage: ask the publisher for Contributor access, see [docs/distribution-verification.md](docs/distribution-verification.md). **Reset preferences** clears them. |

More messages: [docs/install-and-usage.md](docs/install-and-usage.md).

## Known limitations

- **Distribution:** a link works for one organization only; other organizations publish their own copy (see below).
- **Real connectors are only partly verified.** Everything was tested with recorded sample data and on the publisher's own account only; a colleague's account and the optional "Load the full list from Jira" button are not verified.
- The sprint selector takes typed names; there is no sprint list.
- Jira reads the first 100 results.
- Not tested with a screen reader or on a real phone.
- Outside-organization use is **untested** (documented as unsupported).
- Scheduling only **prepares a draft**; you still review and submit. Automatic submit is planned for v1.1.

### Who can use which link

| Case | Works? |
|---|---|
| **Installing an existing shared Artifact** (someone sends you a link) | Yes, if you are in the same organization as the publisher and have Jira and Slack connectors. Open it, allow access. |
| **Publishing your own Artifact from GitHub** | Yes. This is the Quick Start above. The link is private to you until you share it. |
| **Sharing within an organization** | Yes: share your artifact with colleagues as **Viewer**. Each person uses their own Jira and Slack and has private settings. Not verified with a second account yet. Never give Editor rights. |
| **Using the app outside the original organization** | Not supported by Claude today: connector calls do not run for outside viewers, so one public link cannot serve other organizations. Not tested from an outside account. |

The author's own artifact is private and is not shared. Evidence and the outside test still owed: [docs/distribution-verification.md](docs/distribution-verification.md).

## Developer guide

Needs Node 20+; no dependencies.

```bash
npm test          # unit tests (node --test)
npm run build     # reproducible build into dist/
npm run package:release -- --tag=v1.0.6  # package the matching prebuilt release
npm run demo      # run the app on localhost with synthetic data, no network
./scripts/scan-release.sh   # release hygiene scan
```

The manual source path is for contributors: clone the repository, run the checks above, and publish `dist/index.html` plus all files under `dist/src/`. End users should use the release prompt instead.

Architecture: [docs/architecture.md](docs/architecture.md) · Privacy and security: [docs/privacy-and-security.md](docs/privacy-and-security.md) · Scope: [docs/product-scope.md](docs/product-scope.md) · Release checklist: [docs/publishing-checklist.md](docs/publishing-checklist.md).

## Contributing and License

Contributions: [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md). Licensed under the [MIT licence](LICENSE).

By Kelvyn Thai: [GitHub](https://github.com/kelvyn-thai) · [dev.to](https://dev.to/kelvynthai) · [LinkedIn](https://www.linkedin.com/in/kelvyn-thai-822a52171/).
