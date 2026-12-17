# Publishing checklist (nothing here has been done)

**Final release confirmation (author, one step, before the first push or public artifact):** Kelvyn Thai confirms publication rights, the MIT licence and the distribution plan. Local preparation is not blocked by it.

Then:

1. `npm test && npm run build && ./scripts/scan-release.sh` pass.
2. Update `LICENSE` (remove the "PROPOSED" block) and the README status banner.
3. Create the public GitHub repository, enable private vulnerability reporting (Settings, Code security), push `main`.
4. Tag a release with a zip of `dist/` plus source.
5. Publish an organization copy per [publish-your-own-copy.md](publish-your-own-copy.md) and test it.
6. After a link is tested for its audience: `node scripts/make-qr.mjs <link> --verified`, commit `assets/share-qr.svg`, add it to the README.
