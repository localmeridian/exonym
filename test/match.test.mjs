// Finding the Wikidata item a place belongs to, when nobody has linked them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { besideSite, betterKnown, borrowed, isIsle, isSite, namesakes, nearby, sameName, sharing } from '../tools/nearby.mjs';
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

test('the entry everybody knows, beside one hardly anyone has written about', () => {
  const p = [{ id: 'samui', name: 'Ko Samui', lat: 9.535, lon: 99.935 }, { id: 'kc', name: 'Kowloon City', lat: 22.33, lon: 114.19 }, { id: 'nt', name: 'Nha Trang', lat: 12.245, lon: 109.19 }, { id: 'big', name: 'Palma', lat: 39.57, lon: 2.65 }];
  const towns = [['Qkow', 'Kowloon', 22.32, 114.18, 90], ['Qnt', 'Nha Trang', 12.25, 109.18, 160], ['Qp2', 'Palma', 39.58, 2.66, 100]], isles = [['Qsam', 'Ko Samui', 9.5, 100, 71], ['Qfar', 'Ko Samui', 7, 100, 99]];
  const known = { samui: 4, kc: 2, nt: 4, big: 90 }, f = betterKnown(p, (id) => known[id], towns, isles);
  assert.deepEqual(f.get('samui'), { isle: 'Qsam' });
  assert.deepEqual(f.get('nt'), { town: 'Qnt' });
  assert.equal(f.get('kc'), undefined); // Kowloon City is not Kowloon
  assert.equal(f.get('big'), undefined); // known well enough already
  assert.deepEqual(betterKnown([at('i', 'Icheon-si', 37.28, 127.44)], () => 0, [['Q42136', 'Icheon', 37.28, 127.44, 41]], []).get('i'), { town: 'Q42136' });
});

test('names that say they are an island', () => {
  for (const n of ['Ko Samui', '苏梅岛', 'Самуи (остров)', 'เกาะสมุย', '사무이섬', 'Camano Island', 'Insel Rügen']) assert.ok(isIsle(n), n);
  for (const n of ['Samui', 'Phuket', 'Самуй', 'Koror', 'Adana']) assert.ok(!isIsle(n), n);
});

test('a village and the commune around it share their names', () => {
  const near = [['Qvil', 'Cristești', 47.633, 26.733, 11], ['Qcom', 'Cristești, Botoșani', 47.636, 26.736, 20], ['Qfar', 'Cristești', 46.5, 24.48, 30], ['Qdis', 'Pillpinto District', -13.954, -71.76, 13], ['Qpoor', 'Pillpinto', -13.953, -71.76, 1], ['Qsaga', 'Saga County', 29.3, 87.2, 21], ['Qkc', 'Kowloon City', 10, 10, 30]];
  const f = namesakes([{ ...at('v', 'Cristeşti', 47.633, 26.733), cc: 'RO' }, { ...at('p', 'Pillpinto', -13.953, -71.762), cc: 'PE' }, { ...at('s', 'Saga', 29.3, 87.2), cc: 'CN' }, { ...at('k', 'Kowloon', 10, 10), cc: 'IN' }], near);
  assert.deepEqual([...f], [['v', ['Qcom', 'Qvil']], ['p', ['Qdis']]]); // Saga may be written many ways; Kowloon City is another place
});

test('a town and its district, each spelt its own way', () => {
  const rows = [['Qtown', 'Jandairis', 36.3947, 36.6889, 15], ['Qdistrict', 'Jindires', 36.4143, 36.6971, 7]];
  assert.deepEqual(nearby([at('j', 'Jindayris', 36.395, 36.689)], rows).get('j'), ['Qtown', false]);
  assert.equal(nearby([at('j', 'Jindayris', 36.395, 36.689)], rows.map((r) => [...r.slice(0, 4), 7])).get('j'), undefined); // alike in every way: no telling
});

test('a suburb with its city\'s population, and a town listed twice', () => {
  const p = (id, name, lat, lon, pop, links, cc = 'US') => ({ id, name, lat, lon, pop, links, cc, a1: '1' });
  const { suburbs, twice } = borrowed([
    p('c', 'Chattanooga', 35.0456, -85.3097, 181099, 86), p('e', 'East Chattanooga', 35.0654, -85.2491, 154024, 1),
    p('r', 'Red Bank', 35.1123, -85.2941, 11769, 34), p('k', 'Cherthala', 9.6844, 76.3356, 45827, 27, 'IN'), p('s', 'Shertallai', 9.6860, 76.3400, 45474, 0, 'IN'),
    p('7', 'Marseille 07', 43.2828, 5.3626, 35981, 10, 'FR'), p('6', 'Marseille 06', 43.2872, 5.3806, 43360, 1, 'FR'),
  ]);
  assert.deepEqual([...suburbs], [['e', 'c']]);
  assert.deepEqual([...twice], [['s', 'k']]);
});
test('the same name, or the same and something more', () => {
  for (const [a, b] of [['Esslingen', 'Esslingen am Neckar'], ['Hennef (Sieg)', 'Hennef'], ['Al Khafjī', 'Khafji']]) assert.ok(sameName(a, b), a);
  for (const [a, b] of [['Licheng', 'Zengcheng District'], ['Narutochō-mitsuishi', 'Naruto'], ['Cẩm Phả Mines', 'Cẩm Phả']]) assert.ok(!sameName(a, b), a);
});

test('a town is not its abbey, its station or the camp beside it', () => {
  const rows = [['Q1', 'Cluny Abbey', 46.434, 4.659, 51], ['Q2', 'Cluny', 46.434, 4.66, 58], ['Q3', 'canton of Cluny', 46.43, 4.65, 13], ['Q4', 'Cluny', 46.6, 4.66, 90]];
  const cluny = { id: '1', name: 'Cluny', lat: 46.43318, lon: 4.65845 }, found = (labels) => besideSite([cluny], () => labels, rows).get('1');
  assert.equal(found(['Cluny Abbey']), 'Q2'); // beside it, not the one farther off
  assert.equal(found(['Cluny']), undefined);
  assert.equal(isSite('Battle', 'Battle'), false); assert.equal(isSite('Orchard MRT station', 'Orchard'), true);
  assert.equal(isSite('Newcastle', 'Newcastle'), false); assert.equal(isSite('Sanur Beach', 'Sanur'), false);
  assert.equal(isSite('Shankill (Castle ward)', 'Shankill'), false);
});

test('two places joined to one item: the same town twice, or one with the names of another', () => {
  const P = (id, name, lat, lon, pop, a1 = '1', cc = 'BR') => ({ id, name, lat, lon, pop, a1, cc, q: 'Q1' }), at = (lat, lon) => () => [{ lat, lon }];
  const run = (list, w, name = list[0].name, fixed) => { const r = sharing(list, w, () => name, fixed); return [[...r.twice], [...r.astray], [...r.copied]]; };
  assert.deepEqual(run([P(1, 'Chang-hua', 24.07, 120.56, 226564), P(2, 'Changhua', 24.08, 120.54, 226564)], at(24.07, 120.54)), [[[2, 1]], [], []]);
  assert.deepEqual(run([P(1, 'Breu Branco', -4.0, -49.7, 67332), P(2, 'Breu Branco', -3.77, -49.57, 0)], at(-3.77, -49.57)), [[[2, 1]], [], []]); // put in the wrong spot
  assert.deepEqual(run([P(1, 'Reinach', 47.49, 7.59, 19216, 'BL'), P(2, 'Reinach', 47.25, 8.18, 7845, 'AG')], at(47.49, 7.59)), [[], [2], []]);
  assert.deepEqual(run([P(1, 'Lystrup', 56.24, 10.24, 10116), P(2, 'Lystrup', 56.0, 9.9, 10116)], at(56.24, 10.24)), [[], [2], [2]]); // its people were the other's too
  assert.deepEqual(run([P(1, 'Red Lake', 51.02, -93.83, 4366), P(2, 'Red Lake', 51.06, -93.72, 1177)], at(51.02, -93.83)), [[], [2], []]);
  assert.deepEqual(run([P(1, 'Brennero', 47.0, 11.5, 2066), P(2, 'Colle Isarco', 46.99, 11.5, 1026)], at(47.0, 11.5)), [[], [2], []]);
  assert.deepEqual(run([P(1, 'Tafo', 6.73, -1.61, 50457), P(2, 'New Tafo', 6.74, -1.6, 30380)], at(6.73, -1.6)), [[], [], []]);
  assert.deepEqual(run([P(1, 'Sector 12', 28.6, 77.0, 9000), P(2, 'Sector 21', 28.605, 77.0, 5000)], at(28.6, 77.0)), [[], [2], []]);
  assert.deepEqual(run([P(1, 'Kakogawachō-honmachi', 34.77, 134.83, 271634), P(2, 'Kakogawa', 34.76, 134.9, 0)], at(34.757, 134.84), 'Kakogawa'), [[[2, 1]], [], []]); // the city, and its hall
  assert.deepEqual(run([P(1, 'Saint Charles', 38.6, -76.94, 36376), P(2, 'St. Charles', 38.61, -76.93, 33379)], at(38.6, -76.94)), [[[2, 1]], [], []]);
  assert.deepEqual(run([P(1, 'Ganta', 7.23, -8.98, 63523), P(2, 'Ganta', 7.0, -8.6, 13802)], () => [{ lat: 7.23, lon: -8.98 }, { lat: 7.0, lon: -8.6 }]), [[], [], []]); // an item in two places tells us nothing
  assert.deepEqual(run([P(1, 'Red Lake', 51.02, -93.83, 4366), P(2, 'Red Lake', 51.06, -93.72, 1177)], at(51.02, -93.83), 'Red Lake', (p) => p.id === 2), [[], [], []]); // corrected by hand
});
