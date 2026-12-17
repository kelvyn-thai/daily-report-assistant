# Publishing checklist

**Final release confirmation:** given by Kelvyn Thai on 2026-12-17 for publication of the source under the MIT licence. Sharing the Claude Artifact is a separate step.

Then:

1. `npm test && npm run build && node scripts/package-release.mjs --validate-only && ./scripts/scan-release.sh` pass.
2. `LICENSE` and the README status banner are final (done for v1.0.0).
3. Create the public GitHub repository, enable private vulnerability reporting (Settings, Code security), push `main`.
4. Push a matching `vX.Y.Z` tag. The release workflow verifies the version, packages the complete prebuilt app, generates `SHA256SUMS`, and creates or updates the GitHub Release.
5. Publish an organization copy per [publish-your-own-copy.md](publish-your-own-copy.md) and test it.
6. After a link is tested for its audience: `node scripts/make-qr.mjs <link> --verified`, commit `assets/share-qr.svg`, add it to the README.
