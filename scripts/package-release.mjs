import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const UTF8_FLAG = 0x0800;
const ZIP_VERSION = 20;
const ZIP_DATE_1980_01_01 = 0x0021;

const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const file = join(dir, name);
  return statSync(file).isDirectory() ? walk(file) : [file];
});

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let value = n;
  for (let i = 0; i < 8; i += 1) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
  return value >>> 0;
});

const crc32 = (data) => {
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
};

function createStoredZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.from(entry.data);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(ZIP_VERSION, 4);
    local.writeUInt16LE(UTF8_FLAG, 6);
    local.writeUInt16LE(ZIP_DATE_1980_01_01, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    localParts.push(local, name, data);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | ZIP_VERSION, 4);
    central.writeUInt16LE(ZIP_VERSION, 6);
    central.writeUInt16LE(UTF8_FLAG, 8);
    central.writeUInt16LE(ZIP_DATE_1980_01_01, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);
    offset += local.length + name.length + data.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function assertReleaseVersion(version, tag) {
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error(`package.json version is not release-safe: ${version}`);
  if (tag !== `v${version}`) throw new Error(`release tag ${tag} does not match package.json version v${version}`);
}

export function validateBuild(dist) {
  const indexPath = join(dist, 'index.html');
  const html = readFileSync(indexPath, 'utf8');
  if (html.includes('{{VERSION}}')) throw new Error('dist/index.html still contains the version placeholder');
  if (!html.includes('src/app/main.js')) throw new Error('dist/index.html does not reference src/app/main.js');

  const jsFiles = walk(join(dist, 'src')).filter((file) => file.endsWith('.js'));
  if (!jsFiles.length) throw new Error('dist/src contains no JavaScript application files');
  for (const file of jsFiles) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/from\s+['\"](\.{1,2}\/[^'\"]+)['\"]/g)) {
      const dependency = resolve(dirname(file), match[1]);
      if (!dependency.startsWith(resolve(dist) + '/')) throw new Error(`module escapes dist: ${relative(dist, file)} -> ${match[1]}`);
      readFileSync(dependency);
    }
  }

  const unwanted = walk(dist).map((file) => relative(dist, file)).filter((file) => file.includes('node_modules') || file.endsWith('.map'));
  if (unwanted.length) throw new Error(`unwanted release output: ${unwanted.join(', ')}`);
}

export function createReleasePackage({ tag, dist = join(root, 'dist'), output = join(root, 'release-assets') } = {}) {
  const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const releaseTag = tag ?? `v${packageJson.version}`;
  assertReleaseVersion(packageJson.version, releaseTag);
  validateBuild(dist);

  const metadata = {
    name: packageJson.name,
    version: packageJson.version,
    release: releaseTag,
    entry: 'index.html',
    capabilities: 'capabilities.json'
  };
  const files = walk(dist).map((file) => ({ name: relative(dist, file).split('\\').join('/'), data: readFileSync(file) }));
  files.push(
    { name: 'capabilities.json', data: readFileSync(join(root, 'release/capabilities.json')) },
    { name: 'LICENSE', data: readFileSync(join(root, 'LICENSE')) },
    { name: 'INSTALL.md', data: readFileSync(join(root, 'release/INSTALL.md')) },
    { name: 'version.json', data: Buffer.from(`${JSON.stringify(metadata, null, 2)}\n`) }
  );
  files.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  const outputPath = resolve(output);
  if (outputPath === resolve(root) || outputPath === dirname(resolve(root)) || outputPath === resolve('/')) {
    throw new Error(`refusing unsafe release output path: ${outputPath}`);
  }
  rmSync(outputPath, { recursive: true, force: true });
  mkdirSync(outputPath, { recursive: true });
  const archiveName = `daily-report-assistant-${releaseTag}.zip`;
  const archive = createStoredZip(files);
  writeFileSync(join(outputPath, archiveName), archive);
  const digest = createHash('sha256').update(archive).digest('hex');
  writeFileSync(join(outputPath, 'SHA256SUMS'), `${digest}  ${archiveName}\n`);
  console.log(`packaged ${archiveName} (${files.length} files, sha256 ${digest})`);
  return { archiveName, digest, files: files.map(({ name }) => name), output: outputPath };
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isCli) {
  const tagArg = process.argv.find((arg) => arg.startsWith('--tag='));
  const outputArg = process.argv.find((arg) => arg.startsWith('--output='));
  const distArg = process.argv.find((arg) => arg.startsWith('--dist='));
  const dist = distArg ? resolve(distArg.slice('--dist='.length)) : join(root, 'dist');
  if (process.argv.includes('--validate-only')) {
    validateBuild(dist);
    console.log(`validated ${dist}`);
  } else {
    createReleasePackage({
      tag: tagArg?.slice('--tag='.length) ?? process.env.RELEASE_TAG,
      dist,
      output: outputArg ? resolve(outputArg.slice('--output='.length)) : undefined
    });
  }
}
