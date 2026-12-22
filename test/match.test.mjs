// Finding the Wikidata item a place belongs to, when nobody has linked them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearby } from '../tools/nearby.mjs';
import { addresses, article, sameAddress } from '../tools/titles.mjs';

const rows = [['Q10389', 'Bandung', -6.92, 107.61, 114], ['Q571126', 'Bayannur', 40.74, 107.39, 42], ['Q200251', 'Kōchi-shi', 33.56, 133.53, 69], ['Q134093', 'Kōchi Prefecture', 33.56, 133.53, 95],
  ['Q8826', 'Palma de Mallorca', 39.57, 2.65, 119], ['Q1', 'Palma', 39.6, 2.6, 2], ['Q85', 'Cairo', 30.04, 31.24, 250], ['Q72', 'Zurich', 47.37, 8.54, 199],
  ['Q48519117', 'Ōmura', 32.9, 129.95, 2], ['Q385591', 'Ōmura-shi', 32.9, 129.97, 39]];
const at = (id, name, lat, lon, also = '') => ({ id, name, ascii: name, lat, lon, also });

test('the same name close by', () => {
  const f = nearby([at('a', 'Bandung', -6.9, 107.6), at('b', 'Bandung', 6.9, 107.6)], rows);
  assert.deepEqual(f.get('a'), ['Q10389', true]); assert.ok(!f.has('b'));
});
test('nearly the same name, closer by', () => {
  const f = nearby([at('a', 'Bayan Nur', 40.75, 107.4), at('b', 'Kochi', 33.55, 133.53), at('c', 'Palma', 39.57, 2.65, 'Ciutat de Mallorca,Palma de Mallorca'), at('d', 'New Cairo', 30.03, 31.25), at('e', 'Zürich (Kreis 4)', 47.37, 8.53), at('f', 'Ōmura', 32.9, 129.95)], rows);
  assert.deepEqual([...f], [['a', ['Q571126', false]], ['b', ['Q200251', false]], ['c', ['Q8826', false]], ['f', ['Q385591', false]]]);
});
test('an article’s address, however GeoNames wrote it', () => {
  const same = (link, stored) => assert.ok(addresses(link).includes(stored), `${link}: ${addresses(link)}`);
  same('https://en.wikipedia.org/wiki/K%C5%8Dchi%2C_K%C5%8Dchi', 'https://en.wikipedia.org/wiki/K%C5%8Dchi,_K%C5%8Dchi');
  same('http://en.wikipedia.org/wiki/Titan(Saghar)', 'https://en.wikipedia.org/wiki/Titan(Saghar)');
  same("https://fr.m.wikipedia.org/wiki/L'Isle", 'https://fr.wikipedia.org/wiki/L%27Isle');
  assert.deepEqual(addresses('https://www.osasco.sp.gov.br/'), []); assert.deepEqual(addresses('https://en.wikipedia.org/wiki/%E0%A4%A'), []);
  assert.equal(sameAddress('<https://en.wikipedia.org/wiki/A_%28b%29>'), sameAddress(addresses('https://en.wikipedia.org/wiki/A_(b)')[0]));
  assert.deepEqual(article('<https://ja.wikipedia.org/wiki/%E9%AB%98%E7%9F%A5%E5%B8%82>'), ['ja', '高知市']);
});

test('a place spelt otherwise is found by its sound, if nothing else close by sounds like it', () => {
  const near = (...names) => names.map(([q, n, lat = 11, lon = 77]) => [q, n, lat, lon, 2]), who = (name, rows) => nearby([at('p', name, 11, 77)], rows).get('p')?.[0];
  assert.equal(who('Velampālaiyam', near(['Q1', 'Velampalayam'], ['Q2', 'Tiruppur'])), 'Q1');
  assert.equal(who('Velampālaiyam', near(['Q1', 'Velampalayam', 11.1])), undefined, 'too far');
  assert.equal(who('Velampālaiyam', near(['Q1', 'Velampalayam'], ['Q2', 'Velampalaiyem'])), undefined, 'which of the two?');
  assert.equal(who('Sector 12 Rohini', near(['Q1', 'Sektor 21 Rohini'])), undefined, 'another number');
});
