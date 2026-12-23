## Why

Daily Report Assistant (v1.0.6) uses its own ad-hoc styling: a 760px centred column, top tabs, a fixed-height editor and private colour variables. Code Review Assistant (v1.8.1, primary reference) and Story Point Estimation Assistant (v1.0.1, secondary) share a collapsible left rail, semantic design tokens and a pinned action bar. The three apps should read as one family, and the report editor should use the window instead of leaving it empty.

## What Changes

- Replace the page's private CSS variables with the Assistant Family semantic tokens used by Code Review Assistant (teal brand, neutral greys, success/warning/danger/info pairs, radius, spacing). Add a dark set for the same tokens; the reference apps are light-only and this app must keep both themes.
- Replace the top tab strip with the family's collapsible left rail: app icon and name, Daily report / Settings navigation, Install button. The main pane gets a header with the page title, Jira and Slack connection chips and a compact icon Refresh.
- Report page becomes a workspace: configuration row (channel, date, Generate), an editor that fills the available height, and a pinned action bar holding the target channel/thread line, the status message and Submit to thread.
- Editor header gains a report-state chip (empty, draft, edited, generating, submitted) and three section chips (first section heading, Today, Blocker) that jump to that section in the text. The report stays one editable text box with the existing format.
- Jira evidence and Scheduled draft become compact collapsible cards: beside the editor on wide windows, below it on narrow ones. Evidence statuses render as chips and the summary shows an item count. The schedule summary shows on/off, time and timezone.
- Responsive rules for Claude Desktop window sizes: full rail at 1200px and up, 48px rail (drawer when opened) below, single column below 1100px, 44px touch targets below 560px.
- Shared buttons, fields, cards, chips, banners and inline SVG icons follow Code Review Assistant.
- Version and the privacy disclosure stay visible in one compact footer line.
- Version 1.1.0 (minor: user-visible feature, no breaking change).

Not changing: Jira and Slack adapters, JQL, report generation, selection, duplicate detection, stale-date check, arm/confirm/re-check post flow, scheduling logic and prompt, config schema (`version: 2`), declared capabilities, i18n keys already in use, dependencies (none added).

## Capabilities

### New Capabilities
- `ui-shell`: application shell shared with the Assistant Family: design tokens, light and dark themes, rail navigation, main-pane header with connection status and refresh, responsive breakpoints, footer with version and privacy disclosure.
- `report-workspace`: presentation of the daily-report page: configuration row and its states, editor with state and section chips, Jira evidence panel, scheduled-draft panel, submission bar with target display. Presentation only; the underlying behaviour is unchanged.

### Modified Capabilities

None. `openspec/specs/` is empty; no existing requirement changes.

## Impact

- `src/app/index.template.html`: CSS and markup rewritten. Every element id used by `main.js` and `settings-view.js` is kept.
- `src/app/main.js`: render helpers only (connection chips, target line, evidence rows, state chip, section chips, rail toggle). No change to the generate, check or submit flow.
- `src/app/i18n.js`: new strings for the state chip, section chips and rail labels, in English and Vietnamese.
- `src/app/multi-select.js`, `src/app/settings-view.js`: class names kept; restyled through CSS only.
- New pure helper for section offsets with a unit test; `tests/redesign.test.js` template test extended.
- `package.json`, `CHANGELOG.md`, README screenshots under `assets/`.
- No change to `src/*.js` core, `src/adapters/*`, `release/capabilities.json`.
