# Owner checklist: publishing (nothing here has been done)

0. **Git identity.** Commits must carry the personal GitHub identity, not a company email. Check `git log --format='%an <%ae>'` before pushing.
1. **BLOCKING GATE: confirm in writing that you have the right to release this source.** The code was first written inside a work-related repository, so the author settles their IP and publication-rights position before any push, public Artifact or final licence. Record the confirmation (a dated note in the repo or release issue). Nothing in this repo claims a legal review was done. Only after that, edit `LICENSE` (remove the "PROPOSED" block; holder is proposed as Kelvyn Thai).
2. Run the outside-organization test in [distribution-verification.md](distribution-verification.md) and update that file with real results.
3. `npm test && npm run build && ./scripts/scan-release.sh` must all pass.
4. Create the GitHub repository (public) yourself, add the remote, push `main`. Enable private vulnerability reporting (Settings, Code security); SECURITY.md relies on it.
5. Tag `v0.3.0` (or later) and create a release with a zip of `dist/` plus the source.
6. Publish your own organization's copy by [publish-your-own-copy.md](publish-your-own-copy.md) and test it with a colleague.
7. Only when a link has been tested for its audience: `node scripts/make-qr.mjs <link> --verified`, commit `assets/share-qr.svg`, add it to the README.
8. Replace the README banner "release candidate, licence pending".
