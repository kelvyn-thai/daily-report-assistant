# Install and usage guide

## Before you start

- A Claude account on a plan that can open artifacts.
- The **Jira (Atlassian)** and **Slack** connectors enabled in Claude (Settings, Connectors). The app cannot connect them for you; it tells you which one is missing.
- A link to the app. Which link depends on your organization: see [publish-your-own-copy.md](publish-your-own-copy.md) and [distribution-verification.md](distribution-verification.md).

## Open and install

1. Open the link while signed in to Claude. Approve the connector prompts the first time (Claude asks before the first call).
2. Optional, Claude desktop app only: when an **Install as an app** button appears, click it for a window of its own. It is the same page with the same permissions; installing grants nothing extra. The button does not appear in a browser or on mobile.

## First run

The page lists your Slack channels. Pick one under **Slack channel** on the Daily report tab (your choice is saved automatically). Check the reminder keyword (the text of the bot message you reply to, for example `DAILY REPORT`) under Settings, Advanced settings.

## Daily use

1. **Generate from Jira.** Reads your own items. "Yesterday" = items whose status you changed since the previous working day and that are in the chosen categories (default Done). "Today" = your items in the chosen categories (default To Do and In Progress), plus any extra statuses, minus statuses you leave out, sorted by priority or created date and limited to 1 or 2 (default 2). Pick another **Report date** to prepare a past day: Yesterday follows that date, but Today and To Do suggestions always show your current Jira state (the page says so).
2. Edit the report text directly. What you see is exactly what is posted. **Jira evidence** shows the items behind it.
3. The page checks the day's thread by itself and tells you whether you can post (or why not: already replied, reminder not found, could not verify). **Check again** repeats it.
4. **Submit to thread**, then **Confirm post**. The text is frozen while you confirm, and the duplicate check runs once more right before posting.

## Settings reference (all saved automatically, private to you)

| Setting | Where | Default |
|---|---|---|
| Language, theme | Preferences | English, dark |
| Timezone | Preferences | your browser's zone |
| Greeting, three section labels, default text of the third section | Preferences | `Daily update`, Yesterday / Today / Blocker, `None` |
| Sprint for Today and To Do suggestions | Advanced | current (active) sprint; type a sprint name to use another. Yesterday is not limited by sprint |
| Issue types | Advanced | none selected = all types |
| Yesterday categories | Advanced | Done |
| Today categories, extra included statuses, left-out statuses | Advanced | To Do and In Progress, none, none |
| Today task limit, sort by (priority or created date), direction | Advanced | 2, priority, highest first. Filtering and sorting happen before the limit |
| To Do suggestions: on/off, count, statuses | Advanced | on, 2, any To Do status |
| Stream pattern (regex on the summary prefix, optional) | Advanced | empty (off) |
| Slack reminder keyword | Advanced | `DAILY REPORT` |
| Scheduled draft | Daily report tab | off |

Options in the pickers come from your own recent Jira issues; type to add any other value. **Reset preferences** deletes your saved settings.

Not in the UI: project keys, the Jira site id (only matters with several Jira sites; the page then reports that it cannot choose), working days and holidays. They exist in the saved config.

## Scheduled draft (optional, off by default)

The page cannot create or read scheduled tasks. It builds a setup prompt you copy into the Claude desktop app, which then creates the task using your own connectors. The task only prepares a draft; you review and post it yourself. Automatic submission is planned for v1.1, after unattended duplicate detection and scheduling are verified.

## Troubleshooting

| Message | Do this |
|---|---|
| "Connect Jira and Slack in Claude settings" | Enable the connectors, reload. |
| "needs you to reconnect it" | Reconnect the connector in Claude settings. |
| "No ... message found" | Check channel, date and keyword; the reminder must have been posted today in your timezone. |
| "More than one bot message matches" | Make the keyword more specific. |
| "Could not prove you have not replied" | Nothing is posted by design; read the reason shown and retry. |
| Page says connectors are not available in this view | You are likely outside the publisher's organization or on a public link. Publish your own copy. |
