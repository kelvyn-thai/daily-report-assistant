import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));

test('build copies source modules unchanged and stamps the version', () => {
  const out = mkdtempSync(join(tmpdir(), 'dra-'));
  execFileSync('node', [join(root, 'scripts/build.mjs'), out]);
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /\{\{VERSION\}\}/);
  assert.match(html, />Version<\/span> \d+\.\d+\.\d+\+/);
  assert.match(html, /src="src\/app\/main\.js"/);
  for (const f of walk(join(root, 'src')).filter((x) => x.endsWith('.js'))) {
    const rel = f.slice(join(root, 'src').length);
    assert.equal(readFileSync(join(out, 'src', rel), 'utf8'), readFileSync(f, 'utf8'), rel);
  }
  assert.equal(existsSync(join(out, 'src/types.d.ts')), false);
});
