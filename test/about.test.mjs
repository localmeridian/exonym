import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS } from '../atlas/words.js';
import { ABOUT } from '../atlas/about.js';

test('the About page is whole in every language the atlas itself speaks', () => {
  assert.deepEqual(Object.keys(ABOUT).sort(), Object.keys(WORDS).sort());
  for (const [tag, t] of Object.entries(ABOUT)) {
    assert.deepEqual(Object.keys(t), Object.keys(ABOUT.en), tag);
    for (const [k, v] of Object.entries(t)) assert.ok(v, `${tag}: ${k}`);
    for (const n of ['300', '264', '35', '2026']) assert.ok(t.measured.includes(n), `${tag}: ${n}`);
    assert.ok(WORDS[tag].about.length < 24, `${tag}: a label, not a paragraph`);
  }
});
