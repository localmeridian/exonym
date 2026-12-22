import test from 'node:test';
import assert from 'node:assert/strict';
import { say } from '../lib/say.js';

const han = { 慕: 'mu', 尼: 'ni', 黑: 'hei' };
for (const [name, tag, want] of [
  ['ミュンヘン', 'ja', 'Myunhen'], ['オクラホマシティ', 'ja', 'Okurahomashiti'], ['シャーロット', 'ja', 'Sharotto'], ['ウィーン', 'ja', 'Win'],
  ['뮌헨', 'ko', 'Mwinhen'], ['오클라호마시티', 'ko', 'Okeullahomasiti'], ['म्यूनिख', 'hi', 'Myunikh'], ['कोपनहेगन', 'hi', 'Kopanhegan'], ['मुंबई', 'hi', 'Mumbai'],
  ['লন্ডন', 'bn', 'Landan'], ['மியூனிக்', 'ta', 'Miyunik'], ['ਲੰਡਨ', 'pa', 'Landan'], ['Мюнхен', 'ru', 'Myunkhen'], ['Търговище', 'bg', 'Targovishte'], ['Горлівка', 'uk', 'Horlivka'], ['Λονδίνο', 'el', 'Londino'], ['Μπουένος', 'el', 'Buenos'],
  ['მიუნხენი', 'ka', 'Miunkheni'], ['Երևան', 'hy', 'Yerevan'], ['ሙኒክ', 'am', 'Munik'], ['慕尼黑', 'zh-Hans', 'Muniheі'.replace('і', 'i')],
]) test(`${name} sounds like ${want}`, () => assert.equal(say(name, tag, han), want));

test('it says nothing rather than guess', () => {
  for (const [n, t] of [['ميونخ', 'ar'], ['מינכן', 'he'], ['東京', 'ja'], ['慕尼黑', 'ja'], ['มิวนิก', 'th'], ['München', 'de'], ['慕尼赫', 'zh-Hant']]) assert.equal(say(n, t, han), null, n);
});
