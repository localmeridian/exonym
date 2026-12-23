import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fallback, fold, formsOf, keysOf, matchLang, scriptOf, scriptsFor, slip } from '../lib/text.js';

const same = (...names) => { const [a, ...rest] = names.map(fold); for (const b of rest) assert.equal(b, a, names.join(' ~ ')); };
test('accents, case and apostrophes do not matter', () => {
  same('Łódź', 'lodz', 'LODZ'); same('İzmir', 'izmir', 'IZMIR'); same('Iğdır', 'igdir'); same('Đà Nẵng', 'da nang'); same('Xi’an', "Xi'an", 'xian');
  same('Hawaiʻi', "Hawai'i", 'hawaii'); same('Saint-Étienne', 'saint etienne'); same('L’Aquila', 'laquila'); same('Gdańsk', 'gdansk');
});
test('one letter, several ways to type it', () => {
  same('ΑΘΗΝΑΣ', 'Αθήνας'); same('القاهرة', 'القاهره'); same('أربيل', 'اربيل'); same('Ёлкино', 'елкино'); same('ज़िला', 'जिला'); same('トウキョウ', 'とうきょう'); same('ロンドン', 'ろんどん', 'ﾛﾝﾄﾞﾝ'); same('Ｔｏｋｙｏ', 'tokyo');
});
test('letters that carry meaning stay', () => { for (const [a, b] of [['बाली', 'बलि'], ['ขาว', 'ขว'], ['カラ', 'ガラ'], ['大田', '太田']]) assert.notEqual(fold(a), fold(b)); });
test('Hangul is found as it is being typed', () => { for (const s of ['ㅅ', '서', '서우', '서울']) assert.ok(fold('서울').startsWith(fold(s.normalize('NFKD'))), s); assert.ok(fold('부산').startsWith(fold('붓'))); });
test('letters written out', () => { assert.deepEqual(keysOf('München'), ['munchen', 'muenchen']); assert.deepEqual(keysOf('Århus'), ['arhus', 'aarhus']); assert.deepEqual(formsOf('st louis'), ['st louis', 'saint louis']); });
test('a slip, and no more', () => { assert.ok(slip('reykjavik', 'reykjavk')); assert.ok(slip('oslo', 'olso')); assert.ok(slip('cincinnati', 'cincinatti')); assert.ok(!slip('oslo', 'osaka')); assert.ok(!slip('paris', 'pairsx')); });
test('scripts', () => { assert.equal(scriptOf('Đà Nẵng'), 'Latn'); assert.equal(scriptOf('さいたま市'), 'Jpan'); assert.equal(scriptOf('東京'), 'Hani'); assert.equal(scriptOf('1234'), ''); assert.deepEqual(scriptsFor('sr'), ['Cyrl', 'Latn']); assert.deepEqual(scriptsFor('ja'), ['Jpan', 'Hani', 'Latn']); });
test('a reader gets a local name they can read, else Latin letters', () => {
  assert.equal(fallback(['東京', 'Tokyo'], 'zh-Hans'), '東京'); assert.equal(fallback(['東京', 'Tokyo'], 'fr'), 'Tokyo'); assert.equal(fallback(['Київ', 'Kyiv'], 'bg'), 'Київ'); assert.equal(fallback(['Aberdeen'], 'th'), 'Aberdeen');
});
test('languages asked for and languages there are', () => {
  const have = ['en', 'nb', 'zh-Hans', 'zh-Hant', 'pt', 'he', 'sr', 'tl'];
  for (const [want, got] of [['no', 'nb'], ['zh-TW', 'zh-Hant'], ['zh-CN', 'zh-Hans'], ['zh', 'zh-Hans'], ['pt-BR', 'pt'], ['iw', 'he'], ['fil', 'tl'], ['xx', null], [['xx', 'en-GB'], 'en'], ['', null]]) assert.equal(matchLang(want, have), got, String(want));
});

test('a regional name does not pass for the Latin form everyone knows', () => {
  const taipei = ['臺北', 'Tâi-pak', 'Taipei'];
  assert.equal(fallback(taipei, 'fr'), 'Taipei'); assert.equal(fallback(taipei, 'ja'), '臺北'); assert.equal(fallback(['Palermo', 'Palermu'], 'fr'), 'Palermo');
});
test('languages whose tags Intl turns into another are still found', () => {
  for (const tag of ['pnb', 'mhr', 'bxr', 'gom']) for (const want of [tag, new Intl.Locale(tag).toString()]) assert.equal(matchLang(want, ['en', tag]), tag);
});
test('Portuguese, as Brazil writes it and as Portugal does', () => { for (const [want, got] of [['pt', 'pt'], ['pt-BR', 'pt'], ['pt-PT', 'pt-PT'], ['pt-AO', 'pt-PT']]) assert.equal(matchLang(want, ['pt', 'pt-PT']), got); assert.equal(matchLang('pt-PT', ['pt']), 'pt'); });

test('a nasal in Hindi and its neighbours is written two ways', () => {
  for (const [a, b] of [['बम्बई', 'बंबई'], ['हिन्दी', 'हिंदी'], ['ಬೆಙ್ಗಳೂರು', 'ಬೆಂಗಳೂರು']]) assert.equal(fold(a), fold(b));
  assert.notEqual(fold('पन्ना'), fold('पंना'));
});

test('the Caucasian Ӏ is found as people type it', () => {
  for (const typed of ['ГIала', 'Г1ала', 'гӏала']) assert.equal(fold(typed), fold('ГӀала'));
  assert.equal(fold('Iалхан'), fold('Ӏалхан'));
  assert.equal(fold('1 Мая'), '1 мая'); assert.equal(fold('Пий XII'), 'пии xii');
});
