// Russian names from GeoNames alone: spelt as Wikidata spells a town of the same name in the same country, or dropped if spelt letter by letter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { misread, namesakes, spelledOut } from '../tools/namesake.mjs';
import { spelt } from '../tools/strangers.mjs';

const town = (name, cc, ru, src = 'geonames', local = [[name, 'en']]) => ({ name, cc, local, names: new Map([['ru', { name: ru, src, others: [] }]]) });
const after = (...list) => { namesakes(list); return list[0].names.get('ru'); };

test("a namesake's recorded spelling is used, and the old one still finds the place", () => {
  const c = after(town('Wilson', 'US', 'Вилсон'), town('Wilson', 'US', 'Уилсон', 'wikidata'));
  assert.equal(c.name, 'Уилсон'); assert.deepEqual(c.others, ['Вилсон']);
});
test('but not from another country, another sort of name, or where the sources are of two minds', () => {
  assert.equal(after(town('Wilson', 'US', 'Вилсон'), town('Wilson', 'AR', 'Уилсон', 'wikidata')).name, 'Вилсон');
  assert.equal(after(town('Loma Alta', 'MX', 'Лома Алта'), town('Loma Alta', 'MX', 'Лома-Альта-де-Гомес-Фарьяс', 'wikidata')).name, 'Лома Алта');
  assert.equal(after(town('Selyshche', 'UA', 'Заболотье'), town('Selyshche', 'UA', 'Селище', 'wikidata')).name, 'Заболотье');
  assert.equal(after(town('Wilson', 'US', 'Вилсон'), town('Wilson', 'US', 'Уилсон', 'wikidata'), town('Wilson', 'US', 'Вилсон', 'wikidata')).name, 'Вилсон');
});
test('letter by letter is not a name', () => {
  const zh = [['某', 'zh-Hans']];
  for (const [name, cc, ru, want, local] of [['Chakwama', 'NG', 'Кхакуама', true], ['Wright City', 'US', 'Вригхт Сити', true], ['Lizhi', 'CN', 'Лижи', true, zh], ['Tanzhou', 'CN', 'Танжоу', true, zh],
    ['Bozhou', 'CN', 'Бочжоу', false, zh], ['Rongjiang', 'CN', 'Жунцзян', false, zh], ['Yatou', 'CN', 'Жунчэн', false, zh], ['Nottingham', 'US', 'Ноттингхам', false], ['Khartoum', 'SD', 'Кхартум', false], ['Springhill', 'US', 'Спрингхил', false]])
    assert.equal(spelledOut({ name, cc, local: local ?? [[name, 'en']] }, ru), want, name);
});

test('a name read letter by letter by someone who never heard it is known for what it is', () => {
  const said = (l, name, place, cc = 'GB') => spelt({ name: place, cc }, l, name);
  for (const [l, name, place, cc] of [['bg', 'Хатхерлеигх', 'Hatherleigh'], ['bg', 'Кервиле', 'Kerrville', 'US'], ['bg', 'Лакехилс', 'Lakehills', 'US'], ['bg', 'Нембй', 'Nemby', 'PY'], ['ta', 'வெள்ளிங்கிபோரூக்ஹ்', 'Wellingborough'], ['ta', 'ரோச்டாலே', 'Rochdale'], ['gu', 'લૈઘ', 'Leigh'], ['ar', 'هولتفيلي', 'Holtville', 'US']])
    assert.ok(said(l, name, place, cc), name);
  for (const [l, name, place, cc] of [['bg', 'Брандон', 'Brandon', 'CA'], ['bg', 'Патеа', 'Patea', 'NZ'], ['bg', 'Имигранте', 'Imigrante', 'BR'], ['bg', 'Хенли', 'Henley'], ['ta', 'குக்ஹாம்', 'Cookham'], ['ta', 'பிரௌன்ஸ்வில்லே', 'Brownsville', 'US'], ['gu', 'પશ્ચિમ બેરઘોલ્ટ', 'West Bergholt'], ['ar', 'ناشفيل', 'Nashville', 'US'], ['ru', 'Кервилл', 'Kerrville', 'US']])
    assert.ok(!said(l, name, place, cc), name);
});

test('an English name read by its letters is dropped, unless a sister language says the same or it is read as written', () => {
  const at = (name, uk, cc = 'US', a1) => ({ name, cc, a1, names: new Map(uk ? [['uk', { name: uk, src: 'wikidata' }]] : []) });
  for (const [ru, name, uk] of [['Стагекоач', 'Stagecoach', 'Стейджкоуч'], ['Маурик', 'Maurice', 'Моріс'], ['Клийд', 'Clyde', 'Клайд'], ['Вхатели', 'Whately', 'Вейтлі'], ['Деас Вэлли', 'Death Valley'], ['Холидаи Лейкс', 'Holiday Lakes', 'Голідей-Лейкс'], ['Смок Рис', 'Smoke Rise', 'Смоук-Райз']]) assert.ok(misread(at(name, uk), ru), ru);
  for (const [ru, name, uk, a1] of [['Сентервилл', 'Centerville'], ['Винсент', 'Vincent'], ['Мариетта', 'Marietta'], ['Раймонд', 'Raymond', 'Реймонд'], ['Чимайо', 'Chimayo', 'Чимайо'], ['Овенсвилл', 'Owensville', 'Овенсвілл'], ['Ланикаи', 'Lanikai', undefined, 'HI']]) assert.ok(!misread(at(name, uk, 'US', a1), ru), ru);
});
test('a stray й goes when a sister language has the rest of the name', () => {
  const p = { ...town('Tyndall', 'US', 'Тийндалл') }; p.names.set('uk', { name: 'Тіндалл', src: 'wikidata', others: [] }); namesakes([p]);
  assert.equal(p.names.get('ru').name, 'Тиндалл'); assert.deepEqual(p.names.get('ru').others, ['Тийндалл']);
  for (const [name, ru, want] of [['Beverly Hills', 'Бевърли Хилс'], ['Eagle Point', 'Ийгъл Пойнт'], ["Dar'a", 'Даръа', 'Даръа']]) assert.equal(after(town(name, 'US', ru))?.name, want, ru); // Bulgarian, entered as Russian
});
