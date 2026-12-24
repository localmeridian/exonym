// What a page can rely on: odd input, slow and failing networks, and nothing of ours to trip over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from '../lib/exonym.js';
import { DATA, disk } from './disk.mjs';

const make = (lang, get = disk().get) => open({ base: DATA, lang, fetch: get });
const x = await make('en'), first = async (q, o) => (await x.search(q, o))[0]?.full;

test('a list of languages is kept: the first there are names in', async () => {
  const y = await make(['xx', 'es', 'en']);
  assert.equal(y.lang, 'es'); assert.equal((await y.search('london'))[0].name, 'Londres'); assert.equal((await y.at(51.5, -0.12)).place.nameLang, 'es');
});
test('language tags as people write them, and what is not one', async () => {
  for (const [lang, want] of [['en_US', 'Munich'], ['*', 'Munich'], ['', 'Munich'], [123, 'Munich'], [null, 'Munich'], ['de-CH', 'München'], ['zh-HK', '慕尼黑'], ['zz', 'München'], ['uz-Cyrl', 'München']]) assert.equal((await (await make(lang)).byId(2867714)).name, want, String(lang));
});
test('Serbian in either alphabet', async () => {
  const p = await x.byId(792680);
  assert.equal((await p.in('sr')).full, 'Београд, Централна Србија, Србија'); assert.equal((await p.in('sr-Latn')).full, 'Beograd, Centralna Srbija, Srbija');
});
test('points: strings will do, nonsense is refused', async () => {
  assert.equal((await x.at('48.8566', '2.3522')).place.name, 'Paris'); assert.equal((await x.at(48.8566, 362.3522)).place.name, 'Paris');
  for (const bad of [[NaN, 0], [95, 0], [undefined, 2], [48, null], ['', '']]) await assert.rejects(x.at(...bad), RangeError);
});
test('odd queries find nothing, and break nothing', async () => {
  for (const q of ['', ' ', null, undefined, '...', '(', '[]*\\', '🙂', ',', 'x'.repeat(5000)]) assert.deepEqual(await x.search(q), [], String(q).slice(0, 9));
  assert.equal((await x.search('san', { limit: Infinity })).length, 50);
});
test('a place cannot be changed from outside, and says what it is', async () => {
  const [p] = await x.search('paris');
  assert.throws(() => p.names.push('x'), TypeError);
  assert.deepEqual(Object.keys(p), ['id', 'lat', 'lon', 'pop', 'cc', 'tz', 'names']);
  assert.equal(`${p}`, 'Paris, France'); assert.equal(JSON.parse(JSON.stringify(p)).label, 'Paris, France');
  assert.ok((await x.allNames(p.id)).families.length); assert.ok((await x.allNames(JSON.parse(JSON.stringify(p)))).families.length); assert.equal(await x.allNames(1), null);
});
test('a Chinese name that begins with its state does not have the state said twice', async () => {
  const zh = await make('zh-Hans'), [p] = await zh.search('Águas Lindas de Goiás'), [q] = await zh.search('Colorado Springs');
  assert.equal(p.label, '戈亚斯州阿瓜斯林达斯'); assert.equal(p.full, '巴西 戈亚斯州阿瓜斯林达斯'); assert.equal(p.region, '戈亚斯州');
  assert.equal(q.label, '科罗拉多州 科罗拉多斯普林斯'); // the name begins with the state's, but not with the state
});
test('Taiwan is found as its own papers write it, 臺灣, and as the browser does, 台灣', async () => {
  const zh = await make('zh-Hant'), names = async (q) => (await zh.search(q)).map((p) => p.name).join(' ');
  assert.ok((await names('臺灣')).includes('臺北')); assert.equal(await names('臺灣'), await names('台灣'));
  // and a label has one letter for both, not 台灣 臺北
  const [taipei] = await zh.search('臺北'), [cn] = await (await make('zh-Hans')).search('台北');
  assert.equal(taipei.label, '臺灣 臺北'); assert.equal(taipei.country, '臺灣'); assert.equal(cn.country, '台湾');
});

test("Taiwan's districts are places: Zhongli is not told Neili, and the middle of Taipei is still Taipei", async () => {
  const zh = await make('zh-Hant'), en = await make('en'), at = async (x, lat, lon) => (await x.at(lat, lon)).place.name;
  assert.equal(await at(zh, 24.957, 121.224), '中壢區'); assert.equal(await at(en, 24.957, 121.224), 'Zhongli');
  assert.equal(await at(zh, 25.0478, 121.517), '臺北'); assert.equal(await at(zh, 25.0375, 121.5637), '信義區'); // the main station; the city hall, which is in Xinyi
  assert.equal((await zh.search('中壢'))[0].name, '中壢區'); assert.equal((await en.search('Sanmin, Taiwan'))[0].pop > 300000, true);
  // 東區 is four districts, and with no region shown would not say which: left to its city
  assert.equal(await at(zh, 24.8016, 120.9717), '新竹'); assert.ok(!(await zh.search('東區')).some((p) => p.cc === 'TW' && p.name === '東區'));
});
test('near: of places with one name, the closer first, small ones too', async () => {
  assert.equal(await first('newport', { near: [41.49, -71.31] }), 'Newport, Rhode Island, United States');
  assert.equal(await first('springfield', { near: { lat: 39.8, lon: -89.6 } }), 'Springfield, Illinois, United States');
  await assert.rejects(x.search('newport', { near: 'here' }), TypeError);
});
test('region and country, however they are typed', async () => {
  for (const [q, want] of [['london uk', 'England'], ['paris france', 'France'], ['roma, italia', 'Italy'], ['tokyo, 日本', 'Japan'], ['st. louis, mo', 'Missouri'], ['rome, ga', 'Georgia'], ['portland, me', 'Maine'], ['cambridge, ma', 'Massachusetts'], ['sydney, ns', 'Nova Scotia'], ['san jose costa rica', 'Costa Rica']]) assert.match(await first(q) ?? '', new RegExp(want), q);
});
test('of two languages chosen in a hurry, the last one stays', async () => {
  const d = disk(), y = await make('en', async (u) => { if (u.includes('/ja/')) await new Promise((r) => setTimeout(r, 60)); return d.get(u); });
  await Promise.all([y.use('ja'), y.use('fr')]);
  assert.equal(y.lang, 'fr');
});
test('early answers: a mistake in the page is its own, and nothing comes after an abort', async (t) => {
  t.mock.method(console, 'error', () => {});
  assert.ok((await x.search('london', { onEarly: () => { throw new Error('the page'); } })).length);
  const stop = new AbortController(); let calls = 0;
  const going = x.search('londo', { signal: stop.signal, onEarly: () => calls++ }); stop.abort();
  await assert.rejects(going, { name: 'AbortError' }); assert.equal(calls, 0);
});
test('failures say what failed, and are not remembered', async () => {
  await assert.rejects(make('en', async () => new Response('<!doctype html>')), /manifest\.json is not JSON: is base/);
  let down = true; const d = disk(), y = await make('en', async (u) => (down && u.includes('find/') ? new Response('', { status: 503 }) : d.get(u)));
  await assert.rejects(y.search('newport'), /find\/\d+\.json: HTTP 503/); down = false; assert.ok((await y.search('newport')).length);
});
