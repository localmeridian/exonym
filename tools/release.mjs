#!/usr/bin/env node
// Pack what a site needs, the library and its data, as raw/release/exonym-<version>.tar.gz, and name it in
// data/VERSION. Publishing it is a separate step: see "A release" in docs/DESIGN.md.
//
//   node tools/release.mjs v0.1.0
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url).pathname, tag = process.argv[2];
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? '')) { console.error('usage: node tools/release.mjs v0.1.0'); process.exit(1); }
const dir = ROOT + 'raw/release/', { version, build } = JSON.parse(readFileSync(ROOT + 'out/manifest.json', 'utf8'));
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir + 'exonym/lib', { recursive: true });
cpSync(ROOT + 'out', dir + 'exonym/data', { recursive: true });
for (const f of ['exonym.js', 'text.js', 'say.js']) cpSync(ROOT + 'lib/' + f, dir + 'exonym/lib/' + f);
for (const f of ['LICENSE', 'LICENSE-DATA.md']) cpSync(ROOT + f, dir + 'exonym/' + f);
cpSync(ROOT + 'raw/SNAPSHOT.json', dir + 'exonym/SNAPSHOT.json');
const file = `exonym-${tag}.tar.gz`;
execFileSync('tar', ['-czf', dir + file, '-C', dir, 'exonym'], { env: { ...process.env, COPYFILE_DISABLE: '1' } });
rmSync(dir + 'exonym', { recursive: true });
const sha256 = createHash('sha256').update(readFileSync(dir + file)).digest('hex');
writeFileSync(ROOT + 'data/VERSION', JSON.stringify({ version: tag, data: version, build, url: `https://github.com/localmeridian/exonym/releases/download/${tag}/${file}`, sha256 }, null, 2) + '\n');
console.log(`raw/release/${file}  ${sha256}`);
