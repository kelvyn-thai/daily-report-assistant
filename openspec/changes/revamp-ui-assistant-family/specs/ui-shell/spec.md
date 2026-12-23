## ADDED Requirements

### Requirement: Assistant Family design tokens
The page SHALL define its colours, radii and spacing as the semantic tokens used by Code Review Assistant (`--background`, `--foreground`, `--card`, `--border`, `--primary`, `--primary-foreground`, `--neutral-*`, `--success-*`, `--warning-*`, `--danger-*`, `--info-*`, `--ring`, `--r-*`, `--sp-*`), and every colour used by a component SHALL come from one of those tokens.

#### Scenario: Light values match the reference
- **WHEN** the light theme is active
- **THEN** `--primary` is `#0F766E` and the token values equal those in Code Review Assistant 1.8.1, except `--ring`, which is darkened to `#0369A1` so the focus indicator reaches 3:1 on white

#### Scenario: No private colour variables remain
- **WHEN** the template CSS is inspected
- **THEN** none of the former variables (`--bg`, `--panel`, `--ink`, `--line`, `--accent`, `--soft`) is defined or referenced

### Requirement: Light and dark themes
The page SHALL render in light and dark themes selected by the existing theme preference (System, Light, Dark), and body text and control labels SHALL meet WCAG AA contrast (4.5:1) against their background in both themes.

#### Scenario: Saved dark preference
- **WHEN** a user whose saved theme is Dark opens the app
- **THEN** the page renders with the dark token set without a settings change

#### Scenario: System preference
- **WHEN** the theme preference is System and the OS switches to dark
- **THEN** the page renders with the dark token set

### Requirement: Rail navigation
The app SHALL present a left rail containing the application icon, the application name and navigation buttons for Daily report and Settings, and the rail SHALL be collapsible to an icon-only width.

#### Scenario: Switch page
- **WHEN** the user activates Settings in the rail
- **THEN** the settings page is shown, the report page is hidden and the Settings button is marked selected

#### Scenario: Collapse the rail
- **WHEN** the user activates the rail toggle
- **THEN** the rail shrinks to its icon-only width and each navigation button keeps its accessible name

#### Scenario: Keyboard use
- **WHEN** the user moves through the rail with the keyboard
- **THEN** every rail control is reachable and shows a visible focus ring

### Requirement: Main-pane header
The main pane SHALL show a header with the current page title, the Jira and Slack connection status and a compact Refresh action, visible whether the rail is open or collapsed.

#### Scenario: Connector disconnected
- **WHEN** the Slack connector is unavailable
- **THEN** the Slack chip shows the disconnected style and wording and the Jira chip is unaffected

#### Scenario: Refresh
- **WHEN** the user activates Refresh
- **THEN** the same reload behaviour as before runs, including the warning when unsaved edits exist

### Requirement: Responsive layout
The layout SHALL adapt to the window width: full rail at 1200px and wider; below 1200px an icon-only rail that opens as a drawer over the page; a single content column below 1100px; and interactive controls at least 44px tall below 560px. No width from 360px upward SHALL cause horizontal page scrolling.

#### Scenario: Narrow window
- **WHEN** the window is 400px wide
- **THEN** the report page is one column, controls are at least 44px tall and the page does not scroll horizontally

#### Scenario: Rail opened on a narrow window
- **WHEN** the user opens the rail at 400px wide
- **THEN** the rail overlays the page with a scrim, the page layout does not change, and choosing a page, activating the scrim or pressing Escape closes it

#### Scenario: Wide window
- **WHEN** the window is 1280px wide
- **THEN** the rail is fully open and the editor and side panels sit side by side

### Requirement: Footer with version and privacy disclosure
The page SHALL show the application version and the existing privacy disclosure text in a compact footer that is present whether the rail is open or collapsed. Below 1100px the footer is at the end of the scrolling page.

#### Scenario: Version shown
- **WHEN** the built page is opened
- **THEN** the footer shows `Version` followed by the package version and build suffix inside the element with id `app-version`

#### Scenario: Disclosure kept
- **WHEN** the footer is read in English or Vietnamese
- **THEN** the privacy disclosure text is the same as in version 1.0.6

### Requirement: Saved settings unaffected
The redesign SHALL NOT change the stored configuration format, and every setting available in version 1.0.6 SHALL remain available with the same effect.

#### Scenario: Existing user
- **WHEN** a user with a saved version 2 configuration opens the redesigned app
- **THEN** all saved values load and no migration or reset occurs
