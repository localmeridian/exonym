import test from 'node:test';
import assert from 'node:assert/strict';
import { byLetter } from '../tools/byletter.mjs';

const cn = (name) => ({ name, cc: 'CN' });
test('a name read letter by letter from Pinyin is told from one that is said', () => {
  for (const [s, tag, p] of [['क्सीणगतां', 'hi', 'Xiangtan'], ['ज़हेनजियांग', 'hi', 'Zhenjiang'], ['किणान', 'hi', 'Qian’an'], ['జహుచెంగ్', 'te', 'Zhucheng'], ['Ξίνγιανγκ', 'el', 'Xinyang'], ['डॅकिंग', 'mr', 'Daqing'], ['킹헤', 'ko', 'Qinghe']]) assert.equal(byLetter(s, tag, cn(p)), true, s);
  for (const [s, tag, p] of [['शियामेन', 'hi', 'Xiamen'], ['चंग्ज़्हौ', 'hi', 'Changzhou'], ['झांगजियाजी', 'mr', 'Zhangjiajie'], ['Σιάν', 'el', 'Xi’an']]) assert.equal(byLetter(s, tag, cn(p)), false, s);
});
test('what people do write is left alone, whatever the sound', () => {
  for (const [s, tag, p] of [['ಕ್ಸಿಯಾನ್', 'kn', 'Xi’an'], ['కింగ్ యాంగ్', 'te', 'Qingyang'], ['அன்கிங்', 'ta', 'Anqing'], ['شاوكسينج', 'ar', 'Shaoxing']]) assert.equal(byLetter(s, tag, cn(p)), false, s);
});
test('x is no ks in Malta or Vietnam, nor at the start of a Mexican name; but it is in Félix and Xanten', () => {
  assert.equal(byLetter('क्साघार', 'mr', { name: 'Xagħra', cc: 'MT' }), true);
  assert.equal(byLetter('लोंग क्सयूएन', 'mr', { name: 'Long Xuyên', cc: 'VN' }), true);
  assert.equal(byLetter('एक्सलापा', 'mr', { name: 'Xalapa de Enríquez', cc: 'MX' }), true);
  assert.equal(byLetter('सो फीलिक्स दो ज़िंगू', 'hi', { name: 'São Félix do Xingu', cc: 'BR' }), false);
  assert.equal(byLetter('קסנטן', 'he', { name: 'Xanten', cc: 'DE' }), false);
});
test('a final e is said in Japan and Turkey, and an I is no eye', () => {
  for (const [s, tag, name, cc] of [['डेट', 'mr', 'Date', 'JP'], ['రైజ్', 'te', 'Rize', 'TR'], ['आयसे', 'mr', 'Ise', 'JP'], ['હકોડેટ', 'gu', 'Hakodate', 'JP']]) assert.equal(byLetter(s, tag, { name, cc }), true, s);
  for (const [s, tag, name, cc] of [['दाते', 'hi', 'Date', 'JP'], ['इसे', 'hi', 'Ise', 'JP'], ['ओवैसेय', 'hi', 'Owase', 'JP'], ['लील', 'hi', 'Lille', 'FR']]) assert.equal(byLetter(s, tag, { name, cc }), false, s);
  assert.equal(byLetter('ಬೆಲ್ಗ್ರೇಡ್', 'kn', { name: 'Belgrade', cc: 'RS' }), false);
});

test('the k of an ng is not the k of an x', () => {
  const at = (name) => ({ name, cc: 'CN', labels: { en: name } });
  assert.equal(byLetter('Κουανγκσί', 'el', at('Guangxi')), false);
  assert.equal(byLetter('Νινγκσιά', 'el', at('Ningxia')), false);
  assert.equal(byLetter('Σανμένκσια', 'el', at('Sanmenxia')), true);
  assert.equal(byLetter('షాంక్సి', 'te', at('Shanxi')), true);
});
