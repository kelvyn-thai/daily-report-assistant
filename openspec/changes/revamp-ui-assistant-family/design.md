## Context

- App: static Claude Artifact, vanilla JS modules, no framework, no dependencies. UI lives in `src/app/index.template.html` (CSS + markup), `main.js` (flow and render), `settings-view.js`, `multi-select.js`, `i18n.js`, `theme.js`.
- `main.js` binds by element id; `tests/redesign.test.js` asserts every `$('id')` exists in the template and that `<details id="evidence">` is present. `tests/build.test.js` asserts the footer text `>Version</span> X.Y.Z+`.
- References inspected locally (OBSERVED 2026-12-23):
  - Code Review Assistant 1.8.1 `src/app/index.template.html`: semantic tokens (`--primary`, `--card`, `--border`, `--success-background`…), teal brand `#0F766E`, 256px rail collapsing to 48px, `pane-head` 52px, filled inputs with bottom rule, `.btn` / `.btn.primary` / `.icon-btn`, `.chip`, `.banner`, pinned `.footer-bar`, breakpoints 1200 and 900. Light theme only.
  - Story Point Estimation Assistant 1.0.1 `styles.css`: 220px sidebar collapsing to 64px, nav buttons with `aria-selected`, chips, banners. Indigo accent, light only.
- Current app already uses teal `#0f766e` as accent, so the brand colour is unchanged.
- No screenshot was attached to the request. "Before" is captured from the local demo (`npm run demo`) at v1.0.6.
- The user asked for autonomous execution with one review before release, so Checkpoints 1 and 2 are folded into that review. The working build in the demo runtime serves as the design prototype.
- The request lists a React composition skill. Not applicable: there is no React here and adding it would break the no-dependency constraint.

## Goals / Non-Goals

**Goals:**
- Same tokens, shell, controls and states as Code Review Assistant.
- Editor is the largest element at every window size.
- Light and dark themes, both meeting WCAG AA text contrast.
- Zero behaviour change in generate, duplicate check, stale-date check, confirm and post.

**Non-Goals:**
- Splitting the report into separate fields or a rich-text editor.
- A shared CSS package across the three repos.
- Changing settings fields, config schema, capabilities, adapters or core logic.
- Loading web fonts.

## Decisions

1. **Copy the Code Review token names and light values; author the dark values here.**
   Alternative: keep the current short names (`--bg`, `--panel`) and only change values. Rejected: the names are the shared vocabulary; same names let CSS move between apps. Dark values are new because neither reference has them; they map onto the same semantic names under `[data-theme=dark]`, which `theme.js` already sets.

2. **Left rail replaces the tab strip; ids `tab-report` and `tab-settings` are kept on the rail buttons.**
   `main.js` only toggles `aria-selected` on those ids, so navigation logic is untouched. Rail state (open or mini) is a `data-nav` attribute on the shell, toggled by one button, not persisted. Alternative: persist in config. Rejected: would touch the config schema.

3. **Connection chips and Refresh sit in the main-pane header, not the rail.**
   In the 48px rail they would be hidden, and connection state must always be visible. The rail carries icon, name, navigation and Install.

4. **Workspace layout: CSS grid, editor column plus a 340px side column at 1100px and up.**
   Evidence and Scheduled draft move to the side column; below 1100px they stack under the editor. The textarea flexes to fill height (min 220px) instead of a fixed 268px. The action bar is pinned at the bottom of the main pane, as in Code Review.

5. **One textarea stays; sections are distinguished by chips, not by colouring the text.**
   A textarea cannot style ranges. Alternatives: three fields (rejected: changes the report model, a test forbids it) or a highlight overlay behind the textarea (rejected: fragile scroll and wrap sync for a cosmetic gain). Three chips in the editor header show each heading and its line count; clicking one selects that heading in the textarea. Offsets come from a pure function `sectionOffsets(text, headings)` with a unit test. A heading missing from hand-edited text renders its chip disabled.

6. **Report-state chip derives from state that already exists.**
   empty (no text), generating (busy flag), draft (generated, untouched), edited (existing `#edited` condition), submitted (after a successful post). No new state machine; the existing `#edited` element becomes this chip.

7. **Target line moves into the action bar next to Submit.**
   Same element (`#target`), same classes (`ok`, `past`, `bad`), same text. Only its position changes, so the channel and thread are read right before the button.

8. **Evidence stays a table inside `<details id="evidence">`.**
   Status cell becomes a `.chip`; summary line gets a count. Key links keep the existing safe-URL rule.

9. **Version and disclosure: one muted footer line at the bottom of the main pane, with `id="app-version"` on the version element.**
   Keeps the `Version X.Y.Z+…` text the build test checks, stays visible when the rail is collapsed, and gives the rollout tooling the id it looks for.

10. **Icons: inline SVG, 18px, stroke 2, `currentColor`**, the same style as Code Review. No icon library.

11. **Font stack copied from Code Review** (`"Nunito Sans Variable","Nunito Sans",system-ui,…`). No font file is shipped by either app, so it resolves to the system font unless installed. Report text stays monospace.

12. **Below 1200px the open rail is a drawer with a scrim**, as in Code Review Assistant. An open 256px rail in the grid left 144px of content at 400px (review finding).

13. **`--ring` is `#0369A1`, not the reference `#0EA5E9`.** The reference value is 2.8:1 on white, below the 3:1 needed for a focus indicator. This is the one deliberate token difference; the same fix should go to Code Review Assistant.

14. **Phones (below 560px): target line and status go above the editor; only Submit stays pinned.** A fully pinned bar covered half the screen, and an unpinned one pushed the thread warning below the fold.

15. **Section and state logic live in `src/app/sections.js` as pure functions** (`sectionOffsets`, `reportState`) so they are unit-tested. "Submitted" requires the same text, date and channel that were posted. All three headings are captured at generation time.

## Risks / Trade-offs

- [Markup rewrite drops an id `main.js` needs] → existing template test fails; it is extended to cover the new ids.
- [Dark tokens are new and unreviewed elsewhere] → contrast is computed for every text/background pair and checked in screenshots.
- [Demo runtime is a stub, not Claude] → visual and flow checks are labelled OBSERVED in demo only; real-runtime behaviour stays UNVERIFIED until the artifact is updated after approval.
- [Section chips misread a hand-edited report] → chip disables when its heading is not found; nothing else depends on it.
- [Rail takes 48px on narrow windows] → below 1100px content is single column; rail stays at 48px like Code Review.
- [Evidence rows use CSS grid on table rows] → Chrome keeps table semantics; Safari and Firefox with a screen reader are unverified.
- [Multi-select popover opens under the hint text, not under its field] → unchanged from 1.0.6, left for a later change.
- [Public release needs a Codex review] → if Codex cannot be run from this session it is reported as a blocker, not replaced.

## Migration Plan

- No data migration. Saved settings, theme and language load unchanged.
- Rollback: revert the branch; the artifact is only updated after release approval, in place.

## Open Questions

- None blocking. README screenshots are regenerated from the demo with synthetic data.
