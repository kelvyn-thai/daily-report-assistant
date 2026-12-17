# Changelog

## 0.3.0 - release candidate (unreleased)

First independent open-source preparation.

- Removed organisation-specific defaults. Defaults are now neutral: no excluded statuses (was a two-status list), no stream filter (was a bracket-prefix regex), greeting "Daily update", UTC unless the browser reports a zone.
- New Settings fields: project keys, stream-filter regex (optional, off by default), the three section labels, default Blocker text.
- UI text follows the configured issue types and section labels.
- To Do suggestions now work without a stream filter (first items of the open sprint, capped).
- Tests: fixtures and examples rewritten with synthetic data; default-dependent tests now set their rules explicitly; one test added for the neutral defaults.
- Added `npm run demo` (stubbed runtime, synthetic data), logo, screenshots, docs, QR script (not run).

## 0.2.0 and earlier

Internal pilot versions. History intentionally not carried over.
