# Contributing

Thanks for helping. Maintainer: [Kelvyn Thai](https://github.com/kelvyn-thai); open an issue or pull request on the repository. This is a small, dependency-free project; please keep it that way.

## Setup

```bash
node --version   # 20 or newer
npm test
npm run build
npm run demo     # http://127.0.0.1:4173/ with synthetic data
```

## Rules

- **No real data.** Fixtures, tests, docs and screenshots use synthetic names, emails (`@example.com`), Slack IDs (`U0000000XX`) and Jira keys. Reviewers will reject real identifiers.
- **Safety first.** The app must never post without the explicit confirm click and a fresh duplicate check. Anything incomplete or unparsed must end in `UNVERIFIED`, not `PROCEED`.
- **Only `slack_send_message` may write** to an external service. New connector tools need a reason in the pull request and an update to the declaration in `docs/publish-your-own-copy.md`.
- **No new runtime dependencies** and no build tooling beyond `scripts/build.mjs`.
- **Config changes are additive** inside `version: 2`; older saved settings must still load.
- Core logic lives in `src/*.js` (pure, tested); `src/adapters/` talks to connectors; `src/app/` is the page. Put new logic in the core with a test.
- Connector response formats are parsed from fixtures in `tests/fixtures`. If a connector changes its format, add a new synthetic fixture and a failing test first.

## Pull requests

Describe the behaviour change, list the tests added, and state what you ran (`npm test`, `npm run build`, and `npm run demo` if the UI changed).
