# Changelog

## 1.1.2 - 2026-12-23

- Maintenance: project instructions (`CLAUDE.md`) gain a scope control rule and a definition of "ship". No change to the app.

## 1.1.1 - 2026-12-23

- Maintenance: removed the finished planning notes for the 1.1.0 redesign from the repository and stopped tracking local agent tool folders. No change to the app.

## 1.1.0 - 2026-12-23

- Changed: new look shared with the Assistant Family apps. A collapsible left sidebar replaces the top tabs; Jira and Slack status and Refresh are in the page header. Light and dark themes are both kept.
- Changed: the report editor now fills the window. Jira evidence and Scheduled draft are compact panels beside it on wide windows and below it on narrow ones. Evidence opens after the first Generate on wide windows.
- Changed: the thread line ("where this will post"), the status message and Submit to thread are in one bar at the bottom. On phone-width windows the thread line and status sit above the editor and Submit stays pinned.
- Added: a report state label (Empty, Generating, Draft, Edited, Submitted) and three section buttons that jump to the first section, Today and Blocker in the text. The report is still one editable text box with the same format.
- Changed: the Scheduled draft summary shows On or Off, then the time, timezone and setup state.
- Fixed: the "Date changed. Generate again" message is cleared when you select the generated date again.
- Fixed: the channel menu says "Loading…" until channels have loaded, instead of "No channels found".
- No change to Jira queries, report generation, duplicate detection, the date check, the confirm step, scheduling, saved settings or required permissions.

## 1.0.6 - 2026-12-23

- Fixed: the release ZIP now includes `LICENSE`.
- Changed: GitHub Actions are pinned to commit SHAs; the QR script pins its `qrcode` version.
- Docs: removed the stale release-candidate notes; `SECURITY.md` points to the enabled private reporting route.

## 1.0.5 - 2026-12-22

- Changed: "Today" now lists at most 2 items (setting: 1 or 2), filtered and sorted before the limit is applied.
- Added: sort Today by priority (default, highest first) or created date, in either direction. Rank breaks ties. The To Do fallback uses the same order and never exceeds the limit.
- Changed: the default Today categories are now To Do and In Progress. Saved settings keep their own categories.
- Changed: the scheduled-task setup prompt now states the Today query, order and limit. Recreate an existing scheduled task to pick these up.

## 1.0.4 - 2026-12-21

- Changed: the first report heading is no longer hardcoded. It is the configured Yesterday label (default "Yesterday") only when the previous working day is the calendar day before the report date; otherwise it is "Last <weekday>", so a Monday report reads "Last Friday:". Holidays, working days, timezone and a manually selected report date are respected.
- The same rule is used by manual reports (preview, copy, Slack post) and stated in the scheduled-task setup prompt. Weekday names are English.
- Fixed: Submit is now disabled when the selected report date differs from the date the report was generated for, so a report for one day cannot be posted to another day's thread. The "Date changed. Generate again" warning is unchanged, hand-typed reports stay submittable, and the confirm step re-checks the date.
- Added regression tests for Monday, adjacent days, holidays, custom working days, month/year boundaries, timezone, manual date override and a customised heading.
- No change to Jira queries, selection or Slack duplicate detection. A Yesterday section that comes back empty can be a Settings issue: the "Issue types" filter applies to Yesterday as well as Today, so include every type you work on (for example Task and Sub-task).

## 1.0.3 - 2026-12-21

- Fixed: the scheduled-task setup prompt now states the previous-working-day rule (Monday reports Friday by default; holidays and custom working days are respected) and computes it at run time in the configured timezone. It also includes the Yesterday JQL with run-time date placeholders, so scheduled runs use the same policy as manual reports.
- The prompt also states the Yesterday selection (dedupe by issue key, current status category from the config) and documents the Jira profile-timezone caveat.
- Added tests for Monday, month/year boundary, timezone and prompt consistency.

## 1.0.2 - 2026-12-17

- Added dependency-free CI and tagged-release workflows for Node 20.
- Added deterministic prebuilt Artifact packages with installation metadata and SHA-256 checksums.
- Changed the primary installation path to a one-prompt, no-Git, no-Node.js Claude installation flow.
- Documented verified Artifact behavior, required Jira and Slack capabilities, update behavior and organization-sharing limits.

## 1.0.1 - 2026-12-17

- Fixed: the Slack message layout. Every section now has a blank line around it, so "Today:" and "Blocker:" are no longer nested under the previous bullet in Slack.
- Changed: new users get the Dark theme by default. Saved theme choices are kept.
- Docs: beginner-first README with a Quick Start prompt, a step-by-step guide and new screenshots.

## 1.0.0 - 2026-12-17

First independent open-source preparation, rebuilt on the redesigned UI (settings v2, language and theme, report date, optional scheduling prompt).

- Defaults are neutral: no excluded statuses, no stream filter (regex now optional and off), greeting "Daily update", UTC unless the browser reports a zone.
- New Settings fields: the three section labels and the default Blocker text (greeting, keyword, stream pattern, statuses, categories and timezone are configurable too).
- Today and To Do suggestions are limited to the current sprint by default (configurable); Yesterday is not.
- Hardening: connector error results are thrown, never read as success; a stream regex matching empty text is rejected; blank greeting adds no empty line.
- To Do suggestions now work without a stream filter (first items of the open sprint, capped).
- Tests: fixtures and examples rewritten with synthetic data; default-dependent tests now set their rules explicitly; one test added for the neutral defaults.
- v1.0 is manual review and submission only: the "Submit automatically" option was removed; the optional schedule only prepares a draft. Saved configs that had it load safely and drop the key. Automatic submission is planned for v1.1, after unattended duplicate detection and scheduling are verified.
- Added `npm run demo` (stubbed runtime, synthetic data), logo, screenshots, docs, QR script (not run).

## 0.2.0 and earlier

Pre-release versions. History not carried over.
