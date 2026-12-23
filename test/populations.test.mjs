// Whose populations may be used, and which figure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alike, latest, within } from '../tools/populations.mjs';

test('the latest figure, and never zero', () => {
  assert.deepEqual(latest([['2001-01-01', 900], ['2021-01-01', 700], ['', 5000]]), ['2021-01-01', 700]);
  assert.deepEqual(latest([['2021-01-01', 0], ['2011-01-01', 40]]), ['2011-01-01', 40]); assert.equal(latest([['', 0]]), null); assert.equal(latest(undefined), null);
});
test('a country counts only where Wikidata counts the same thing', () => {
  const many = (x, n = 40) => Array.from({ length: n }, (_, i) => x * (0.9 + i / 200));
  assert.ok(alike(many(1))); assert.ok(!alike(many(3))); assert.ok(!alike(many(1, 10))); assert.ok(!alike([...many(1), ...many(5, 10)]));
});
test('a part of a large city is not weighed by itself', () => {
  const belgrade = { id: 1, cc: 'RS', lat: 44.804, lon: 20.465, pop: 1273651 }, hull = { id: 2, cc: 'GB', lat: 53.745, lon: -0.336, pop: 314018 };
  assert.ok(within({ id: 3, cc: 'RS', lat: 44.82, lon: 20.46 }, [belgrade, hull])); assert.ok(!within({ id: 4, cc: 'GB', lat: 53.756, lon: -0.2 }, [belgrade, hull])); assert.ok(!within(hull, [hull]));
});
