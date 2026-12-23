## ADDED Requirements

### Requirement: Report configuration row
The report page SHALL present the Slack channel selector, the report date picker and a primary Generate from Jira action in one row, and SHALL show distinct loading, empty, disconnected and error states for them.

#### Scenario: Channels loading
- **WHEN** channels have not loaded yet
- **THEN** the selector shows a loading option and Generate is disabled

#### Scenario: No channel available
- **WHEN** the channel list is empty
- **THEN** the selector says no channel was found and Generate stays disabled

#### Scenario: Generation fails
- **WHEN** Jira returns an error during generation
- **THEN** the status message is shown in the danger style and the previous report text is kept

### Requirement: Editor is the main focus
The report SHALL remain one editable text box in the existing format, and the editor SHALL grow to fill the available height of the workspace instead of a fixed height.

#### Scenario: Tall window
- **WHEN** the window is 900px tall
- **THEN** the editor occupies the space between the configuration row and the action bar

#### Scenario: Manual edit
- **WHEN** the user types in the editor
- **THEN** the text is kept and submitted exactly as typed

### Requirement: Report state indicator
The editor header SHALL show one state chip reflecting the report: empty, generating, draft, edited or submitted.

#### Scenario: Generating
- **WHEN** generation is in progress
- **THEN** the chip reads generating and shows a spinner

#### Scenario: Edited
- **WHEN** the user changes generated text
- **THEN** the chip reads edited and Discard edits is offered

#### Scenario: Submitted
- **WHEN** the report was posted successfully
- **THEN** the chip reads submitted in the success style

#### Scenario: Channel changed after posting
- **WHEN** the report was posted to one channel and the user selects another channel
- **THEN** the chip no longer reads submitted

### Requirement: Section chips
The editor header SHALL show one chip for each of the three report sections, labelled with the heading actually used in the report (for example "Last Friday" instead of "Yesterday"), and activating a chip SHALL move the selection to that heading in the text.

#### Scenario: Monday report
- **WHEN** the report for a Monday is generated with default working days
- **THEN** the first chip reads "Last Friday"

#### Scenario: Jump to section
- **WHEN** the user activates the Today chip
- **THEN** the editor is focused with the Today heading selected

#### Scenario: Heading removed by hand
- **WHEN** the user deletes a section heading from the text
- **THEN** that chip is disabled and the other chips still work

#### Scenario: Label renamed after generation
- **WHEN** a section label is changed in Settings after the report was generated
- **THEN** the chips keep the headings that are in the generated text

### Requirement: Copy report
The editor header SHALL offer a compact Copy report action that copies the current editor text.

#### Scenario: Copy
- **WHEN** the user activates Copy report
- **THEN** the current text is copied and a confirmation is shown

### Requirement: Jira evidence panel
The page SHALL show Jira evidence in a collapsible panel listing, for each issue, its key (linked when a safe site URL is known), status as a chip, summary and the section it was used in, with the item count in the panel summary.

#### Scenario: After generation
- **WHEN** a report was generated from five issues
- **THEN** the panel summary shows the count 5 and the panel lists five rows

#### Scenario: Collapsed on load
- **WHEN** the page loads
- **THEN** the evidence panel is collapsed and, when opened, explains that a report must be generated first

#### Scenario: Opens beside the editor after generation
- **WHEN** a report is generated with at least one issue and the window is 1100px or wider
- **THEN** the evidence panel opens in the side column and can be collapsed again

### Requirement: Scheduled draft panel
The page SHALL show scheduling in a compact collapsible panel whose summary displays whether it is enabled and, when enabled, the time and timezone. The scheduling controls and setup prompt SHALL behave as in version 1.0.6.

#### Scenario: Disabled
- **WHEN** scheduling is off
- **THEN** the summary chip reads off and the controls are hidden until it is switched on

#### Scenario: Enabled
- **WHEN** scheduling is on at 09:00 in UTC
- **THEN** the summary shows on, 09:00 and the timezone

### Requirement: Submission bar
The page SHALL show a pinned action bar containing the target Slack channel and thread line, the status message and a prominent Submit to thread action. Below 560px the target line and status message SHALL sit above the editor and only Submit to thread stays pinned. Duplicate detection, the stale-date check, and the arm, confirm and re-check steps SHALL behave as in version 1.0.6.

#### Scenario: Target shown before submit
- **WHEN** a channel and date are selected and the thread was found
- **THEN** the bar shows the channel and thread next to Submit to thread

#### Scenario: Date changed after generation
- **WHEN** the selected date differs from the date the report was generated for
- **THEN** Submit to thread is disabled and the existing warning is shown

#### Scenario: Duplicate found
- **WHEN** the user's reply already exists in the thread
- **THEN** nothing is posted and the existing duplicate message is shown

#### Scenario: Confirm step
- **WHEN** the user activates Submit to thread on a valid report
- **THEN** the existing confirm and cancel controls appear in the bar and the post happens only after confirmation
