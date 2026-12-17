# Install and usage guide

## Before you start

- A Claude account on a plan that can open artifacts.
- The **Jira (Atlassian)** and **Slack** connectors enabled in Claude (Settings, Connectors). The app cannot connect them for you; it tells you which one is missing.
- A link to the app. Which link depends on your organization: see [publish-your-own-copy.md](publish-your-own-copy.md) and [distribution-verification.md](distribution-verification.md).

## Open and install

1. Open the link while signed in to Claude. Approve the connector prompts the first time (Claude asks before the first call).
2. Optional, Claude desktop app only: when an **Install as an app** button appears, click it for a window of its own. It is the same page with the same permissions; installing grants nothing extra. The button does not appear in a browser or on mobile.

## First run

The Settings tab opens by itself. Pick the Slack channel (filter the list by typing), check the reminder keyword (the text of the bot message you reply to, for example `DAILY REPORT`), then **Save settings**. You can use an unsaved channel immediately; Save keeps it.

## Daily use

1. **Generate from Jira.** Reads your own items. "Yesterday" = items whose status you changed since the previous working day and that are Done. "Today" = your items in the active status category, minus excluded statuses.
2. Edit any of the three text boxes. The preview shows the exact Slack message.
3. **Check duplicate.** The app finds today's reminder message in the channel and confirms you have not replied in its thread. If it cannot prove that, it stops and says why.
4. **Submit to thread**, then **Confirm: post as me**. The message is frozen at the first click so what you confirm is what is posted. The duplicate check runs once more right before posting.

## Settings reference

| Setting | Meaning | Default |
|---|---|---|
| Channel | Slack channel with the reminder thread | none (you pick) |
| Reminder keyword | Text that identifies the reminder bot message | `DAILY REPORT` |
| Issue types | Jira types to read | `Task, Sub-task` |
| Project keys | Limit to these projects | empty (all) |
| Statuses left out of Today | e.g. `In Review` | empty |
| To Do suggestions | If nothing is in progress, suggest open-sprint To Do items | on |
| Stream filter | Optional regex on the summary prefix; suggestions must share a prefix with something you finished | empty (off) |
| Greeting | First line of the message | `Daily update` |
| Section labels | Names of the three sections | Yesterday / Today / Blocker |
| Blocker text | Default line in the third section | `None` |
| Timezone | IANA zone for "today" and working days | your browser's zone |

Not configurable in the UI yet: Jira status categories (`Done`, `In Progress`), the To Do status name, working days and holidays. Teams with non-English Jira status names need a code change.

**Reset my settings** deletes your saved settings document.

## Troubleshooting

| Message | Do this |
|---|---|
| "Connect Jira and Slack in Claude settings" | Enable the connectors, reload. |
| "needs you to reconnect it" | Reconnect the connector in Claude settings. |
| "reminder message was not found" | Check channel and keyword; the reminder must have been posted today in your timezone. |
| "More than one bot message matches" | Make the keyword more specific. |
| "Could not prove you have not replied" | Nothing is posted by design; read the reason shown and retry. |
| Page says connectors are not available in this view | You are likely outside the publisher's organization or on a public link. Publish your own copy. |
