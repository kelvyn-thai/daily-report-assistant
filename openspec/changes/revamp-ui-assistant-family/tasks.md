## 1. Baseline

- [x] 1.1 Create branch `feature/ui-revamp-assistant-family` from `main`
- [x] 1.2 Run `npm test` and record the baseline (127 passing at v1.0.6)
- [x] 1.3 Capture "before" screenshots from `npm run demo`: report and settings, light and dark, 1280px and 400px

## 2. Tokens and shared components (CSS)

- [x] 2.1 Replace `:root` variables in `src/app/index.template.html` with the Code Review Assistant semantic tokens (light)
- [x] 2.2 Add the dark token set under `[data-theme=dark]` and compute contrast for each text/background pair (AA)
- [x] 2.3 Restyle shared components on the new tokens: `.btn`, `.btn.primary`, `.icon-btn`, fields, `.chip`, `.banner`/`.target`, `details` cards, `.sw`, `.seg`, spinner, focus ring
- [x] 2.4 Restyle multi-select (`.ms-*`) and settings sections (`.sect`, `.grid2`, `.advgrid`, `.rule`) on the new tokens, class names unchanged
- [x] 2.5 Confirm no former variable name remains in the template or in JS inline styles

## 3. Shell

- [x] 3.1 Add the rail: app icon, name, nav buttons keeping ids `tab-report` and `tab-settings`, rail toggle, Install row
- [x] 3.2 Add the main-pane header: page title, `#conn` chips, icon Refresh keeping id `reload`
- [x] 3.3 Add the footer line with `id="app-version"`, version text and privacy disclosure
- [x] 3.4 Wire the rail toggle and page title in `main.js` (`data-nav`, `aria-expanded`); no change to tab logic
- [x] 3.5 Add breakpoints: 1200px (mini rail), 1100px (side column stacks), 900px (single column), 560px (44px targets)

## 4. Report workspace

- [x] 4.1 Lay out configuration row, flexible-height editor and side column (evidence, scheduled draft)
- [x] 4.2 Move `#target`, `#status` and `#act` into the pinned action bar
- [x] 4.3 Add pure `sectionOffsets(text, headings)` with unit tests (found, missing heading, renamed first heading, empty text)
- [x] 4.4 Render section chips in the editor header and select the heading on click
- [x] 4.5 Turn `#edited` into the report-state chip (empty, generating, draft, edited, submitted) from existing state
- [x] 4.6 Evidence: status as chip, item count in the summary; keep `<details id="evidence">` and the safe-link rule
- [x] 4.7 Scheduled draft: summary shows on/off, time, timezone; controls unchanged
- [x] 4.8 Add new i18n strings in English and Vietnamese

## 5. Tests

- [x] 5.1 Extend the template test: new ids exist, `id="app-version"` present, former CSS variables absent
- [x] 5.2 Run `npm test`; all prior tests still pass
- [x] 5.3 Run `npm run build` and the capability check; declared capabilities unchanged

## 6. QA in the demo runtime

- [x] 6.1 Walk critical flows (Copy not exercised: clipboard is unavailable to the automated browser): load, generate, edit, discard, date change (stale), duplicate, confirm, post, schedule on/off, settings save, theme and language switch
- [x] 6.2 Capture "after" screenshots matching 1.3
- [ ] 6.3 Check keyboard order, focus rings, accessible names in the collapsed rail, reduced motion (names and reduced-motion rule checked; hands-on keyboard and screen-reader pass not done)
- [x] 6.4 Check no horizontal scroll from 360px to 1280px (wider not measured)

## 7. Independent review

- [x] 7.1 Independent code review of the diff (separate session, not the implementer)
- [x] 7.2 Independent UI/UX review of screenshots against Code Review Assistant
- [x] 7.3 Codex review as required for a public release, or report it as a blocker
- [x] 7.4 Fix confirmed findings and re-run tests

## 8. Release readiness

- [x] 8.1 Bump version to 1.1.0 and add the changelog entry
- [x] 8.2 Update README screenshots with synthetic data
- [x] 8.3 Build the release package and verify checksums
- [x] 8.4 Present before/after screenshots, test results, review findings and open issues for approval
- [ ] 8.5 After approval only: commit, push, PR, tag, update the artifact in place, verify in the real Claude runtime
