# Architecture

```
 Claude (viewer's account)
 +-----------------------------------------------------------+
 |  Artifact page (static: dist/index.html + src/**/*.js)    |
 |                                                           |
 |  app/main.js  UI: tabs, settings, preview, confirm        |
 |      |                                                    |
 |      v                                                    |
 |  workflow.js  generateReport / checkDuplicate / submit    |
 |   |      |        |           |                           |
 |   v      v        v           v                           |
 |  jql.js jira.js report.js   slack.js     config.js dates.js|  <- pure logic, unit-tested
 |   |      ^        |           ^                           |
 |  adapters/jira.js |      adapters/slack.js  adapters/storage.js
 |  adapters/mcp.js (connector caller)                       |
 +-----|------------------------|---------------------|------+
       v                        v                     v
   Jira connector         Slack connector      Claude `db`
   (viewer's own)         (viewer's own)       data/users/<id>/config
```

## Layers

- **Core (pure, no I/O):** `config.js` (defaults, validation, tolerant read), `dates.js` (timezone, working days), `jql.js`, `jira.js` (response normalisation, item selection), `report.js`, `slack.js` (parses the Slack connector's text output, finds the reminder, decides duplicate or not), `workflow.js` (orchestration against injected `jira` and `slack` objects).
- **Adapters:** `jira-options.js` (picker options from Jira), `schedule.js` (setup prompt for optional scheduling), `adapters/mcp.js` wraps the runtime's `callTool`, discovers the Jira and Slack connectors by tool name, `adapters/jira.js` and `adapters/slack.js` call named tools and hand text to the core, `adapters/storage.js` reads and writes the per-user config.
- **UI:** `app/index.template.html`, `app/main.js` (flow), `app/settings-view.js`, `app/multi-select.js`, `app/i18n.js` (English and Vietnamese), `app/theme.js`. No framework.
- **Build:** `scripts/build.mjs` copies `src/**/*.js` and fills the version (package version, git commit, source hash) into the HTML. Output is deterministic for the same tree. `scripts/demo.mjs` serves it with a fake runtime for local trials.

## Runtime capabilities used

`mcp` (Jira, Slack), `db` (private per-user config), `user` (opaque id for the config path), `desktop` (optional install button). Nothing else.

## Key rules in the core

1. **Duplicate check, strictest wins.** Reminder is found among today's channel messages (bot messages matching the keyword; more than one match means `UNVERIFIED`). The thread is read completely (pagination, reply count must match). Slack user id corroborated by email decides identity; otherwise email; otherwise `UNVERIFIED`. Any unparsed message means `UNVERIFIED`. Only `PROCEED` can post.
2. **Post flow.** Preview, check, arm (message frozen), confirm, re-check, post once.
3. **Unknown shapes fail closed.** Connector output that does not match a known format throws `unknown_jira_shape` or yields `UNVERIFIED`.
4. **Config is versioned** (`version: 2`; version 1 is migrated on load with a one-time backup document); newer versions are never overwritten by older code.

## Data flow of one report

Jira (3 JQL searches: done by me since last working day, my active items, optional sprint To Do) -> selection (dedupe, exclude statuses, optional stream filter) -> text -> user edits -> Slack channel read -> thread read -> decision -> `slack_send_message` (reply in thread).
