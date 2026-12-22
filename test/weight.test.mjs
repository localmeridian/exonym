// How much a visitor downloads (gzipped), and whether the files are small enough to serve from anywhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { open } from '../lib/exonym.js';
import { DATA, disk } from './disk.mjs';

const files = readdirSync(DATA, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
test('fits a static host', () => { assert.ok(files.length < 20000, `${files.length} files`); for (const f of files) assert.ok(statSync(f.parentPath + '/' + f.name).size < 2e6, f.name); });
for (const lang of ['en', 'ja', 'ar', 'de', 'hi']) test(`what ${lang} downloads`, async () => {
  const d = disk(), x = await open({ base: DATA, lang, fetch: d.get }), spent = {};
  spent.open = d.take().kb; await x.at(48.2, 16.37); spent.point = d.take().kb; await x.search('vien'); spent.first = d.take().kb; await x.search('vienn'); spent.next = d.take().kb; await x.byId(2761369); spent.id = d.take().kb;
  console.log(lang, JSON.stringify(spent));
  assert.ok(spent.open <= 135, `open ${spent.open} KB`); assert.ok(spent.point <= 80, `point ${spent.point} KB`); assert.ok(spent.first <= 310, `first search ${spent.first} KB`); assert.ok(spent.next <= 90, `next search ${spent.next} KB`);
});
