# Release candidate 0.3.0: notes

## Hygiene scan

Command: `./scripts/scan-release.sh` (uses `git grep` over all non-ignored files; exit 0 = clean).

| Check | Pattern (summary) | Result 2026-12-17 |
|---|---|---|
| Secrets | api key, secret, password, bearer, Slack/GitHub/AWS token prefixes, private-key headers | clean. One known false positive is excluded: the platform's field-restore snippet in `index.template.html` contains the words "secret" and "token" inside a redaction regex. |
| Emails | any address not `@example.com` | clean |
| Slack ids | `U/B/C/G/W` + 8 or more alphanumerics, other than the synthetic `U0000000xx`, `C0TESTCHANx`, `B0000000B1`, `USLACKBOT` | clean |
| Company and locale | former company, product and channel names, previous status names, a former default timezone and its offset, ticket-prefix examples, the private preview id, personal names | clean |
| URLs | any `http(s)://` other than example domains, localhost, doc sources | clean (`example.atlassian.net` in one synthetic fixture is allowed) |
| UUIDs | any UUID other than all-zero synthetic ones | clean |

Manual: all fixtures and demo data re-read; people are `Alice/Bob/Carol/Me Example`, channel `#team-daily` and `#project-alpha`, Jira keys `APP-n`. Screenshots were produced from the demo runtime only.

## Behaviour checks (code and tests)

- Posting from the page is always manual: Submit then Confirm. Optional scheduling only generates a setup prompt for the Claude desktop app (`src/schedule.js`). The setup prompt tells the task not to post anything. Automatic submission is planned for v1.1, after unattended duplicate detection and scheduling are verified.
- Only one call site posts: `submitReport` in `src/workflow.js`, which runs `checkDuplicate` first; the page reaches it only from the armed "Confirm: post as me" click. Tests: "submitReport never posts on SKIP and re-checks before posting".
- Connector tools used: `searchJiraIssuesUsingJql`, `getAccessibleAtlassianResources`, `slack_read_user_profile`, `slack_read_channel`, `slack_read_thread`, `slack_list_user_channels`, `slack_send_message` (call), `slack_search_users` (description only), `executeRead` for `listJiraProjects` and `listJiraStatuses` (optional full-list button; needs declaring and is unverified). Command: `grep -rhoE "'(slack_[a-z_]+|searchJira[A-Za-z]+|getAccessible[A-Za-z]+)'" src | sort | uniq -c`.
- No `fetch`, `XMLHttpRequest`, `WebSocket`, `localStorage`, `eval` or `innerHTML` in `src/`.
- Per-user config path `data/users/<id>/config`; contains no identity.

## Tests changed and why

- `tests/core.test.js`: the shared `cfg` now sets `excludedStatuses: ['In Review']` and a bracket-prefix stream regex explicitly, because the defaults no longer carry those rules. JQL expected string updated to the new excluded list. Timezone examples moved from the former zone to `Asia/Singapore` (epoch recomputed). Added one test for the neutral defaults.
- Fixtures: names and ticket prefixes and timezone offsets replaced by synthetic values; no behaviour change.

## Verification status

See the report accompanying this commit. Not verified: any use from an account outside the publishing organization, the install button in a real desktop app, and a real colleague run of the copy (see distribution-verification.md).

## Rebuild on the redesigned UI

Source: redesign branch HEAD `9ea34c2` (first built from `bd4c569`, then merged incrementally to `b164674`, `2d6eb5b`, `525be50` (focus-safe repaint, 44px targets) and `9ea34c2` (removal of "Submit automatically"); two test conflicts on the Today JQL string, resolved by adding the sprint clause to the expected strings). Method: per-file three-way merge (base = the original source the first candidate was cut from, ours = this repo, theirs = redesign). Conflicts: `package.json`, `config.js`, `storage.js`, `core.test.js`, `main.js`, template. `main.js` and the template were taken from the redesign; the OSS behaviours were re-checked there (see below). 103 tests pass. A case-insensitive scan caught former status names in the redesign's new tests; they were replaced with synthetic ones, and the scan script is now case-insensitive.

Re-checked in the browser against the demo runtime: wording fields apply to the generated report; the channel select and report text lock while a post is armed; Cancel posts nothing; Confirm posts exactly once.

Not carried over (the redesign has no UI for them): project keys and Jira site id fields. 
## Independent review of the final candidate (Codex, read-only)

9 findings. Fixed: reset now deletes all three per-user documents (new test); a Preferences field being typed in is no longer overwritten by another field's save (focus guard); docs corrected (stored documents, past-date semantics, README flow, scheduling wording, known limits). Since removed: the "Submit automatically" option no longer exists (v1.0 is manual only). Not changed: Jira searches read the first 100 results without paging. Mobile controls were brought to 44px touch targets in a later redesign commit. No findings on sprint scope and migration, company data, or configurable preferences.
