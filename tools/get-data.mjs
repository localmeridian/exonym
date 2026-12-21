#!/usr/bin/env node
// Download the released data named in data/VERSION into out/, and check that it is what was released.
// For hosting the atlas or running the tests without building the data yourself.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url).pathname;
const { version, url, sha256 } = JSON.parse(readFileSync(ROOT + 'data/VERSION', 'utf8'));
if (existsSync(ROOT + 'out/manifest.json')) { console.log('out/ is there already; delete it to download the release instead'); process.exit(0); }
const r = await fetch(url);
if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
const b = Buffer.from(await r.arrayBuffer()), got = createHash('sha256').update(b).digest('hex');
if (got !== sha256) throw new Error(`${url} is not the file that was released: expected ${sha256}, got ${got}`);
mkdirSync(ROOT + 'raw', { recursive: true });
const tmp = mkdtempSync(ROOT + 'raw/release-');
writeFileSync(tmp + '/data.tar.gz', b);
execFileSync('tar', ['-xzf', tmp + '/data.tar.gz', '-C', tmp]);
rmSync(ROOT + 'out', { recursive: true, force: true });
renameSync(tmp + '/exonym/data', ROOT + 'out');
rmSync(tmp, { recursive: true });
console.log(`out/ is release ${version}, ${(b.length / 1e6).toFixed(1)} MB`);
