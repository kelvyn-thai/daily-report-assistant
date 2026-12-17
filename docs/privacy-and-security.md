# Privacy and security notes

## What runs where

All code runs in the viewer's browser or Claude desktop window. There is no server operated by this project and no analytics. Connector calls go through Claude with the viewer's own credentials; the page never sees tokens.

## What is stored

One small document per user at `data/users/<id>/config` (the `db` capability, private path): channel id, keyword, Jira preferences, wording. It contains no identity, email, token or report text. **Reset my settings** deletes it. Report text exists only in the page while open and in the Slack message you post.

## Who can see what

- Other users cannot read your private path (platform rule, not encryption).
- The artifact owner and Editors in the owning organization can usually see who opened it and when. They also publish the code that runs with each viewer's Jira and Slack permissions, so viewers trust them. Keep Editors to the minimum.
- Slack messages you post are visible to the channel like any message from you.

## External writes

Besides your own settings document in Claude's per-user storage (save and reset), the only write is `slack_send_message`, reply to the reminder thread, after: preview, successful duplicate check, an explicit "Confirm: post as me" click, and a second duplicate check. Jira is read-only (`searchJiraIssuesUsingJql`, `getAccessibleAtlassianResources`, and `executeRead` with `listJiraProjects` / `listJiraStatuses` for the optional "Load the full list from Jira" button, which is not part of the default declaration and is unverified against a real connector). Slack reads: your profile, channel history, thread, your channels. `slack_search_users` is declared only so the app can read its tool description, which states your own Slack user id; it is never called.

## Fail-closed behaviour

Cannot find the reminder, cannot read the whole thread, cannot identify you, ambiguous reminder, unparsed message: nothing is posted.

## Known limits

- Scheduling is optional and off by default. The page only produces a setup prompt for the Claude desktop app; it never schedules or auto-posts itself.
- Slack and Jira connector output formats can change; parsers are tested against synthetic fixtures only and fail closed.
- A published copy is trusted as much as its publisher. Review `dist/` before publishing; builds are reproducible from source.
- Never put real data in issues or pull requests.
