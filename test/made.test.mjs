// How a name was made: by the sound, by the meaning, or as another name
import test from 'node:test'; import assert from 'node:assert/strict';
import { made } from '../tools/made.mjs';
const how = (place, names) => made(place, [Object.entries(names).map(([tag, name]) => ({ name, langs: [tag] }))])[0];
const NY = { id: 5128581, cc: 'US', name: 'New York City', local: [['New York City', 'en']] };
const all = (place, names, want) => { const got = how(place, names); Object.keys(names).forEach((t, i) => assert.equal(got[i], want[i], `${place.name} ${t} ${names[t]}`)); };

test('spelt by the sound', () => all(NY, { ru: 'Нью-Йорк', de: 'New York', uk: 'Нью-Йорк' }, ['', '', '']));
test('translated in part', () => all(NY, { es: 'Nueva York', el: 'Νέα Υόρκη', pl: 'Nowy Jork' }, ['+New>Nueva', '+New>Νέα', '+New>Nowy']));
test('translated whole', () => all({ id: 3369157, cc: 'ZA', name: 'Cape Town', local: [['Cape Town', 'en']] }, { de: 'Kapstadt', it: 'Città del Capo' }, ['Town>stadt Cape>Kap', 'Town>Città Cape>Capo']));
test('another name', () => { for (const [t, n] of [['la', 'Vindobona'], ['sl', 'Dunaj'], ['hu', 'Bécs']]) assert.equal(how({ id: 2761369, cc: 'AT', name: 'Vienna', local: [['Wien', 'de']] }, { [t]: n })[0], '~', n); });
test('the same characters', () => assert.equal(how({ id: 1850147, cc: 'JP', name: 'Tokyo', local: [['東京', 'ja']], han: '东京' }, { 'zh-Hans': '东京' })[0], '#'));
test('a local name is itself', () => assert.equal(how({ id: 1, cc: 'IT', name: 'Rome', local: [['Roma', 'it']] }, { es: 'Roma' })[0], ''));
test('countries by their code', () => assert.equal(how({ iso: 'CI', cc: 'CI', name: 'Côte d’Ivoire', local: [['Côte d’Ivoire', 'fr']] }, { de: 'Elfenbeinküste' })[0], '='));
