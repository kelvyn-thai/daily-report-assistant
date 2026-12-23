// Prints a QR code (SVG file) for the public share link. Ready, not run for any link yet.
// Usage: node scripts/make-qr.mjs <https-url> --verified [out.svg]
// --verified means: the owner confirmed this link opens and works for its audience (docs/distribution-verification.md).
// Needs network once: it runs `npx qrcode` (the "qrcode" npm package) to avoid shipping a dependency.
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const verified = args.includes('--verified');
const [url, out = 'assets/share-qr.svg'] = args.filter((a) => a !== '--verified');
let ok = false;
try { ok = new URL(url).protocol === 'https:'; } catch { /* handled below */ }
if (!ok) { console.error('Give the final public https share link as the first argument.'); process.exit(1); }
if (!verified) { console.error('Refusing: pass --verified only after the final link was tested (see docs/distribution-verification.md).'); process.exit(1); }
execFileSync('npx', ['--yes', 'qrcode@1.5.4', '-t', 'svg', '-o', out, url], { stdio: 'inherit' });
console.log(`wrote ${out}`);
