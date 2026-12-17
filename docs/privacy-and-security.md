# Privacy and security notes

## What runs where

All code runs in the viewer's browser or Claude desktop window. There is no server operated by this project and no analytics. Connector calls go through Claude with the viewer's own credentials; the page never sees tokens.

## What is stored

Up to three small documents per user under `data/users/<id>/` (the `db` capability, private path): `config` (channel id, keyword, Jira preferences, wording), a one-time `config-v1-backup` written when an old version-1 config is migrated, and `jira-options` (a cache of status and issue-type names from your Jira for the pickers). None contains identity, email, tokens or report text. **Reset preferences** deletes all three. Report text exists only in the page while open and in the Slack message you post.

## Who can see what

- Other users cannot read your private path (platform rule, not encryption).
- The artifact owner and Editors in the owning organization can usually see who opened it and when. They also publish the code that runs with each viewer's Jira and Slack permissions, so viewers trust them. Keep Editors to the minimum.
- Slack messages you post are visible to the channel like any message from you.

## External writes

Besides your own settings document in Claude's per-user storage (save and reset), the only write is `slack_send_message`, reply to the reminder thread, after: preview, successful duplicate check, an explicit "Confirm: post as me" click, and a second duplicate check. Jira is read-only (`searchJiraIssuesUsingJql`, `getAccessibleAtlassianResources`, and `executeRead` with `listJiraProjects` / `listJiraStatuses` for the optional "Load the full list from Jira" button, which is not part of the default declaration and is unverified against a real connector). Slack reads: your profile, channel history, thread, your channels. `slack_search_users` is declared only so the app can read its tool description, which states your own Slack user id; it is never called.

## Fail-closed behaviour

Cannot find the reminder, cannot read the whole thread, cannot identify you, ambiguous reminder, unparsed message: nothing is posted.

## Known limits

- Jira searches read the first 100 results and do not page; a day with more than 100 matching items would give an incomplete report.
- Mobile touch targets: the redesign brought controls to 44px (tag-remove buttons and switches use a 44px hit area around a smaller visible size). Not re-measured in a browser on this standalone.
- v1.0 is manual review and submission only. Automatic submission is planned for v1.1, after unattended duplicate detection and scheduling are verified.

- Scheduling is optional and off by default. The page only produces a setup prompt for the Claude desktop app; it never schedules or posts by itself.
- Slack and Jira connector output formats can change; parsers are tested against synthetic fixtures only and fail closed.
- A published copy is trusted as much as its publisher. Review `dist/` before publishing; builds are reproducible from source.
- Never put real data in issues or pull requests.
