<p align="center"><img src="assets/logo.svg" width="96" alt="Daily Report Assistant logo"></p>

# Daily Report Assistant

**Your standup. Your rules.**

Drafts your daily standup from your own Jira work, lets you edit it, and posts it to your Slack daily-report thread only when you click Submit.

[![License: MIT](https://img.shields.io/github/license/kelvyn-thai/daily-report-assistant)](LICENSE)
[![Release](https://img.shields.io/github/v/tag/kelvyn-thai/daily-report-assistant?label=release)](https://github.com/kelvyn-thai/daily-report-assistant/tags)

![Daily Report Assistant: a generated Yesterday, Today and Blocker report with the Jira and Slack connections shown as green dots](assets/screenshots/02-generate.webp)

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
| A Claude account that can **create Artifacts** | The app runs as a Claude Artifact. |
| **Jira (Atlassian)** and **Slack** connectors turned on in Claude (Settings, Connectors) | The app reads your Jira and posts as you in Slack. |
| For the install steps below: [Node.js](https://nodejs.org/) 20 or newer and [git](https://git-scm.com/) | To build the app from this repository. |
| For "Install with Claude": **Claude Code** (desktop app or terminal) with its artifact tools | Claude does the publishing for you. |

Not sure if your plan can publish artifacts or use connectors? Your Claude admin can tell you. Details: [docs/publish-your-own-copy.md](docs/publish-your-own-copy.md).

## Quick Start: Install with Claude

Open **Claude Code** and paste this whole prompt:

```text
Install the open-source app "Daily Report Assistant" for me.

1. Clone https://github.com/kelvyn-thai/daily-report-assistant into a new folder, then read docs/publish-your-own-copy.md and docs/install-and-usage.md.
2. Check that Node.js is version 20 or newer (tell me if not). Run `npm test` and `npm run build`. If either fails, stop and show me the error. The project has no dependencies, so `npm install` is not needed.
3. Create a PRIVATE Claude Artifact titled "Daily Report Assistant" from every file in dist/ (index.html is the entry; src/ holds its scripts). Do not share it, make it public or change who can see it.
4. Declare the artifact's capabilities with the exact JSON in docs/publish-your-own-copy.md (step 3). The "server" values must match the display names of MY Jira and Slack connectors; check them and tell me if you had to change them.
5. Give me the artifact link.
6. Walk me through first-time setup, one step at a time: turn on the Jira and Slack connectors in Claude settings under Connectors; open the link; click Allow when Claude asks for connector access; choose my Slack channel (it saves by itself); click "Generate from Jira"; read and edit the report.

Rules: never post to Slack and never click Submit for me. Never ask for, type or store any credentials. Never share the artifact. Do not edit the repository files.
```

**What to expect:** Claude returns a link in a few minutes. Open it, allow the connectors when asked, pick your channel, click **Generate from Jira**.

**Verification status** (details in [docs/distribution-verification.md](docs/distribution-verification.md)):

- Verified on 2026-12-17, in Claude Code (desktop app) with one account: clone, `npm test`, `npm run build`, creating a private artifact from `dist/`, declaring the Jira and Slack capabilities, and the page opening and asking for connector access.
- Not verified: other environments (Claude Code in a terminal, claude.ai chat, other tools), other plans, and a full first report from a real Jira and Slack through the prompt. Treat these as untested.

## Manual installation

Same result as the prompt, step by step.

1. **Get the code.**
   ```bash
   git clone https://github.com/kelvyn-thai/daily-report-assistant.git
   cd daily-report-assistant
   ```
   *Downloads the project and goes into its folder.*
2. **Check it works.**
   ```bash
   npm test
   ```
   *Runs the built-in tests (no packages to install). All should pass.*
3. **Build the app.**
   ```bash
   npm run build
   ```
   *Creates the `dist/` folder: the finished app (`index.html` plus a `src/` folder).*
4. **Publish it as your own private Artifact.** In Claude Code, run from this folder: *"Publish the files in dist/ as a new private artifact titled Daily Report Assistant, entry index.html, then declare the capabilities from docs/publish-your-own-copy.md. Do not share it."* Exact steps and the capability JSON: [docs/publish-your-own-copy.md](docs/publish-your-own-copy.md). *This puts the app at a link only you can open.*
5. **Connect Jira and Slack.** In Claude: Settings, Connectors, turn on **Jira (Atlassian)** and **Slack** and sign in to each. Open your link and click **Allow** when asked. *The app then works as you, with your own permissions.*
6. **Install as an app (optional).** Only in the Claude desktop app: if an **Install as an app** button appears, click it for a window of its own. It is the same page with the same permissions. It does not appear in a browser or on a phone, and this step is not verified end to end.

Try it first without Jira or Slack: `npm run demo` opens the app with fake data at `http://127.0.0.1:4173/`.

## How to Use

**Step 1. Connect Jira and Slack.** Turn both connectors on in Claude settings, open the app, allow access. Two dots by the title show the state: grey = not used yet, green = working, "needs reconnect" = reconnect it in Claude settings.

**Step 2. Pick your Slack channel and report date.** Choose the channel that has your team's daily reminder. It saves automatically. The date defaults to today.

![First run: the Slack channel menu, the report date and the Generate from Jira button](assets/screenshots/01-connect-and-channel.webp)

**Step 3. Generate from Jira.** Click **Generate from Jira**. Yesterday is what you moved to Done; Today is what is in progress in your current sprint.

![A generated report with the status line "Report generated: 2 done, 2 for today"](assets/screenshots/02-generate.webp)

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
| Today: categories; also include these statuses; leave these statuses out | Advanced | In Progress; none; none |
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
npm run demo      # run the app on localhost with synthetic data, no network
./scripts/scan-release.sh   # release hygiene scan
```

Architecture: [docs/architecture.md](docs/architecture.md) · Privacy and security: [docs/privacy-and-security.md](docs/privacy-and-security.md) · Scope: [docs/product-scope.md](docs/product-scope.md) · Release checklist: [docs/publishing-checklist.md](docs/publishing-checklist.md).

## Contributing and License

Contributions: [CONTRIBUTING.md](CONTRIBUTING.md). Security reports: [SECURITY.md](SECURITY.md). Licensed under the [MIT licence](LICENSE).

By Kelvyn Thai: [GitHub](https://github.com/kelvyn-thai) · [dev.to](https://dev.to/kelvynthai) · [LinkedIn](https://www.linkedin.com/in/kelvyn-thai-822a52171/).
