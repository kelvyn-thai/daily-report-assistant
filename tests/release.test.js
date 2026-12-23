import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createReleasePackage } from '../scripts/package-release.mjs';

const root = new URL('..', import.meta.url).pathname;
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const releaseTag = `v${packageJson.version}`;

function storedZipEntries(zip) {
  const entries = new Map();
  let offset = 0;
  while (zip.readUInt32LE(offset) === 0x04034b50) {
    const size = zip.readUInt32LE(offset + 18);
    const nameLength = zip.readUInt16LE(offset + 26);
    const extraLength = zip.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    entries.set(zip.subarray(nameStart, nameStart + nameLength).toString(), zip.subarray(dataStart, dataStart + size));
    offset = dataStart + size;
  }
  return entries;
}

test('release package is complete, versioned and reproducible', () => {
  const dist = mkdtempSync(join(tmpdir(), 'dra-dist-'));
  execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), dist]);
  const outputA = mkdtempSync(join(tmpdir(), 'dra-release-a-'));
  const outputB = mkdtempSync(join(tmpdir(), 'dra-release-b-'));
  const first = createReleasePackage({ tag: releaseTag, dist, output: outputA });
  const second = createReleasePackage({ tag: releaseTag, dist, output: outputB });
  const archiveA = readFileSync(join(outputA, first.archiveName));
  const archiveB = readFileSync(join(outputB, second.archiveName));
  assert.deepEqual(archiveA, archiveB);

  const entries = storedZipEntries(archiveA);
  for (const required of ['index.html', 'src/app/main.js', 'capabilities.json', 'INSTALL.md', 'LICENSE', 'version.json']) assert.equal(entries.has(required), true, required);
  assert.equal([...entries].some(([name]) => name.includes('node_modules')), false);
  const capabilities = JSON.parse(entries.get('capabilities.json'));
  assert.equal(capabilities.mcp.servers.find(({ server }) => server === 'Atlassian MCP').tools.includes('executeRead'), true);
  assert.deepEqual(JSON.parse(entries.get('version.json')), {
    name: packageJson.name, version: packageJson.version, release: releaseTag, entry: 'index.html', capabilities: 'capabilities.json'
  });

  const digest = createHash('sha256').update(archiveA).digest('hex');
  assert.equal(readFileSync(join(outputA, 'SHA256SUMS'), 'utf8'), `${digest}  ${first.archiveName}\n`);
});

test('release package rejects a tag that differs from package.json', () => {
  const dist = mkdtempSync(join(tmpdir(), 'dra-dist-'));
  execFileSync(process.execPath, [join(root, 'scripts/build.mjs'), dist]);
  assert.throws(() => createReleasePackage({ tag: 'v9.9.9', dist, output: mkdtempSync(join(tmpdir(), 'dra-release-')) }), /does not match/);
});
