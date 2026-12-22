// Regional languages: a name of their own is kept, a copy of the national language's is not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itsOwn } from '../tools/regional.mjs';
import { LANGUAGES, atHome } from '../tools/languages.mjs';

const scn = LANGUAGES.find((l) => l.tag === 'scn'), szl = LANGUAGES.find((l) => l.tag === 'szl');
const place = (name, lat, lon, more = {}) => ({ name, lat, lon, links: 5, names: new Map([['en', { name, others: [] }]]), ...more });
const palermo = place('Palermo', 38.1, 13.4, { cc: 'IT', a1: '15' }), slaton = place('Slaton', 33.4, -101.6, { cc: 'US', a1: 'TX', links: 40 }), known = (...s) => new Set(s);

test('a spelling of its own is kept near home, and for places known widely', () => {
  assert.ok(itsOwn(palermo, scn, { name: 'Palermu', src: 'wikidata' }, known('palermo')));
  assert.ok(itsOwn(place('Moscow', 55.7, 37.6, { links: 290 }), scn, { name: 'Musca', src: 'wikidata' }, known('moscow', 'mosca')));
  assert.ok(!itsOwn(slaton, scn, { name: 'Slatuni', src: 'wikidata' }, known('slaton')));
});
test('a copy is not, unless the language has an article by that name at home', () => {
  assert.ok(!itsOwn(slaton, scn, { name: 'Slaton', src: 'title', sure: true }, known('slaton')));
  assert.ok(!itsOwn(palermo, scn, { name: 'Palermo', src: 'wikidata' }, known('palermo')));
  assert.ok(itsOwn(palermo, scn, { name: 'Palermo', src: 'title', sure: true }, known('palermo')));
});
test('nor is a copy with the kind of place added', () => {
  const p = place('Krnov', 50.1, 17.7, { cc: 'CZ' });
  assert.ok(!itsOwn(p, szl, { name: 'Gmina Krnov', src: 'wikidata' }, known('krnov')));
  assert.ok(itsOwn(p, szl, { name: 'Karńůw', src: 'wikidata' }, known('krnov')));
});
test('home is a region, and sometimes a part of one', () => {
  const frr = LANGUAGES.find((l) => l.tag === 'frr');
  assert.ok(atHome(scn, palermo) && !atHome(scn, slaton));
  assert.ok(atHome(frr, { cc: 'DE', a1: '10', lat: 54.5, lon: 9 }) && !atHome(frr, { cc: 'DE', a1: '10', lat: 53.9, lon: 10.7 }));
});
test('no language is listed twice', () => assert.equal(new Set(LANGUAGES.map((l) => l.tag)).size, LANGUAGES.length));
