// Finding places however they are typed. Each line: what is typed, on whose page, and the place that must come first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from '../lib/exonym.js';
import { DATA, disk } from './disk.mjs';

const CASES = {
  'accents left out': `lodz en 3093133|gdansk de 3099434|sao paulo en 3448439|reykjavik en 3413829|malmo en 2692969|zurich en 2657896|bogota en 3688689|asuncion en 3439389|merida es 3523349|iasi en 675810|plzen en 3068160|nis en 787657|chisinau en 618426|da nang en 1583992|hai phong en 1581298|tromso en 3133895|hofn en 2630299|ouesso en 2255564|yaounde en 2220957|lome en 2365267|malaga en 2514256|thessaloniki en 734077|cluj napoca en 681290|kutahya en 305268|igdir en 311665|diyarbakir en 316541`,
  'accents put in, right or wrong': `łódź en 3093133|LÓDŹ en 3093133|münchen en 2867714|MÜNCHEN en 2867714|zürich ja 2657896|Zûrich en 2657896|krakòw en 3094802|İSTANBUL en 745044|İzmir en 311046|Đà Nẵng en 1583992|Đa Nang en 1583992|são paulo en 3448439|Sâo Paulo en 3448439`,
  'letters written out': `muenchen en 2867714|koeln en 2886242|duesseldorf en 2934246|aarhus en 2624652|århus en 2624652|goeteborg en 2711537|osnabrueck en 2856883|malmoe en 2692969|strassburg de 2973783|straßburg de 2973783|giessen en 2920512|gießen en 2920512|tromsoe en 3133895`,
  'punctuation and joined words': `xian en 1790630|xi'an en 1790630|xi’an en 1790630|st louis en 4407066|st. louis en 4407066|saint louis en 4407066|saopaulo en 3448439|newyork en 5128581|losangeles en 5368361|danang en 1583992|ho chi minh en 1566083|port-au-prince en 3718426|port au prince en 3718426|washington dc en 4140963|washington d.c. en 4140963|aix en provence en 3038354|aix-en-provence en 3038354|santiago de compostela en 3109642|saint etienne en 2980291|st etienne en 2980291|rostov on don en 501175`,
  'a name from another language': `londres en 2643743|nueva york en 5128581|parigi en 2988507|monaco di baviera it 2867714|varsovie fr 756135|warschau de 756135|den haag en 2747373|la haye fr 2747373|geneve en 2660646|genf de 2660646|ginevra it 2660646|kopenhagen de 2618425|kobenhavn en 2618425|wien en 2761369|vindobona la 2761369|praha en 3067696|firenze en 3176959|bombay en 1275339|calcutta en 1275004|saigon en 1566083|peking de 1816670|kiev en 703448|kyiv en 703448`,
  'other scripts, on an English page': `東京 en 1850147|とうきょう en 1850147|トウキョウ en 1850147|ロンドン en 2643743|ろんどん en 2643743|札幌市 en 2128295|札幌 en 2128295|北京 en 1816670|倫敦 en 2643743|伦敦 en 2643743|上海 en 1796236|서울 en 1835848|서우 en 1835848|부산 en 1838524|Москва en 524901|москва en 524901|санкт-петербург en 498817|Київ en 703448|Αθήνα en 264371|ΑΘΗΝΑ en 264371|αθηνα en 264371|القاهرة en 360630|القاهره en 360630|قاهرة en 360630|تهران en 112931|דמשק en 170654|ירושלים en 281184|กรุงเทพ en 1609350|दिल्ली en 1273294|मुंबई en 1275339|ঢাকা en 1185241|சென்னை en 1264527|თბილისი en 611717|Երևան en 616052|አዲስ አበባ en 344979`,
  'on pages in other languages': `ろんどん ja 2643743|tokyo ja 1850147|こぺんはーげん ja 2618425|コペンハゲン ja 2618425|かるいざわ ja 1860026|ลอนดอน th 2643743|london th 2643743|лондон ru 2643743|لندن ar 2643743|لندن fa 2643743|런던 ko 2643743|नई दिल्ली hi 1261481|Λονδίνο el 2643743`,
  'names no longer used': `saigon en 1566083|constantinople en 745044|leningrad en 498817|konigsberg en 554234|danzig en 3099434|stalingrad en 472757|batavia ru 1642911|bombay ja 1275339|キエフ ja 703448|höfn en 2630299|बंबई hi 1275339|मुम्बई en 1275339|mejico es 3530597|汉城 zh-Hans 1835848|漢城 zh-Hant 1835848|मद्रास hi 1264527|君士坦丁堡 zh-Hans 745044|قسطنطنیه fa 745044|コンスタンティノープル ja 745044|tourane fr 1583992|karl-marx-stadt de 2940132|柯尼斯堡 zh-Hans 554234`,
  'islands, by the names of their articles': `苏梅岛 zh 1154689|蘇梅島 zh-Hant 1154689|Самуй ru 1154689|サムイ島 ja 1154689|濤島 zh-Hant 6698659|Lampedusa it 2524459|Nantucket en 4944903`,
  'names no longer used, in many languages': `Царьград ru 745044|Царгород uk 745044|Византий ru 745044|拜占庭 zh-Hans 745044|Mikligarður is 745044|サイゴン ja 1566083|سايغون ar 1566083|סייגון he 1566083|ไซ่ง่อน th 1566083|ペテルブルク ja 498817|彼得格勒 zh-Hans 498817|پتروگراد fa 498817|लेनिनग्राद hi 498817|スターリングラード ja 472757|ستالينغراد ar 472757|סטלינגרד he 472757|江戸 ja 1850147|에도 ko 1850147|Эдо ru 1850147|巴达维亚 zh-Hans 1642911|바타비아 ko 1642911|봄베이 ko 1275339|பம்பாய் ta 1275339|캘커타 ko 1275004|マドラス ja 1264527|ダンツィヒ ja 3099434|단치히 ko 3099434|シュテッティン ja 3083829|Tenochtitlan en 3530597|テノチティトラン ja 3530597|ニューアムステルダム ja 5128581|京城 ja 1835848|新京 ja 2038180|平安京 ja 1857910|長安 ja 1790630|장안 ko 1790630|الفسطاط ar 360630|Fustat en 360630|Сталинабад ru 1221874|Пишпек ru 1528675`,
  'narrowed by region or country': `paris, texas en 4717560|springfield, il en 4250542|springfield, missouri en 4409896|birmingham, alabama en 4049979|london, ontario en 6058560|london, canada en 6058560|san jose, costa rica en 3621849|valencia, venezuela en 3625549|cordoba, argentina en 3860259|cordoba, spain en 2519240|vancouver, washington en 5814616`,
  'half typed, and a country of many words': `basseterre st. kitts und nevis en 3575551|paris frankr en 2988507`,
  'half typed': `lond en 2643743|pari en 2988507|new y en 5128581|los an en 5368361|san fr en 5391959|rio de en 3451190|копенг ru 2618425|とうき ja 1850147|ny en 5128581`,
  'a slip of the finger': `reykjavk en 3413829|cincinatti en 4508722|barcleona en 3128760|copenhagn en 2618425|new yrok en 5128581|new yok en 5128581|frankfrt en 2925533|edinburhg en 2650225`,
  'a country by another of its names': `istanbul turkey en 745044|istanbul, turkey en 745044|prague, czech republic en 3067696|abidjan, ivory coast en 2293538|kinshasa drc en 2314302|hong kong china en 1819729`,
  'the country or region first': `法国巴黎 zh-Hans 2988507|中国北京 zh-Hans 1816670|日本 东京 zh-Hans 1850147|江苏苏州 zh-Hans 1886760|フランス・パリ ja 2988507|北海道札幌市 ja 2128295|영국 런던 ko 2643743`,
  "a country's name in a language that is not the reader's": `法国巴黎 en 2988507|法国 巴黎 en 2988507|フランス・パリ en 2988507|フランス・パリ ko 2988507|パリ、フランス fr 2988507|munchen allemagne en 2867714|München, Allemagne en 2867714|paris frankreich en 2988507|paris, francja en 2988507|london, kanada en 6058560|valencia spanien fr 2509954|rom italien ja 3169070|париж франция en 2988507|лондон канада en 6058560|باريس، فرنسا en 2988507|런던, 캐나다 en 6058560|पेरिस फ़्रांस en 2988507|frankreich paris en 2988507|estados unidos boston de 4930956`,
  'the letters of a state': `san jose ca en 5392171|san francisco ca en 5391959|santa cruz ca en 5393052|porto al en 3452925`,
  'with a word for town': `서울시 ko 1835848|부산시 ko 1838524|г. москва ru 524901|м. київ uk 703448|thành phố đà nẵng vi 1583992|ciudad de nueva york es 5128581`,
  "a city's own name in full": `京都市 ja 1857910|京都 ja 1857910|大津市 ja 1853574|広島市 ja 1862415|北京市 ja 1816670`,
  'a state, a prefecture or a country by itself': `大阪府 ja 1853909|京都府 ja 1857910|北海道 ja 2128295|愛知県 ja 1856057|神奈川県 ja 1848354|広島県 ja 1862415|沖縄県 ja 1856035|Bavaria en 2867714|Bayern de 2867714|日本 ja 1850147|France fr 2988507`,
  'a region by the name it had, or has in GeoNames alone': `Boucle du Mouhoun en 2361477|Bankui en 2361477|Guiriko fr 2362344|bobo-dioulasso, hauts-bassins en 2362344|potenza, basilicate en 3170027|matadi, bas-congo en 2313002`,
  'a Japanese town by its reading, without the word for city or ward': `なら ja 1855612|ならし ja 1855612|ふじ ja 1864134|ふじさわ ja 1864092|みなと ja 13353696|みなとく ja 13353696|港 ja 13353696|つ ja 1849796|ちば ja 2113015|ちゅうおう ja 13353695|中央 ja 13353695|しながわ ja 1852139|なは ja 1856035|こうふ ja 1859100|おおた ja 8469289|にしとうきょう ja 1850692`,
  'an island by its Japanese name': `石垣島 ja 1861416|奄美大島 ja 7303145|佐渡島 ja 6825492`,
  'written another way': `ベネチア ja 3164603|ヴェネツィア ja 3164603|龍ヶ崎 ja 2111258|鎌ヶ谷 ja 11611942|อยุธยา th 1607532|โฮจิมินห์ th 1566083|זכרון־יעקב he 293067|استانبول fa 745044|kejptaun sr-Latn 3369157`,
};

const langs = new Map(), page = (l) => langs.get(l) ?? langs.set(l, open({ base: DATA, lang: l, fetch: disk().get })).get(l);
for (const [what, cases] of Object.entries(CASES)) for (const c of cases.split('|')) {
  const [, typed, lang, id] = /^(.*) (\S+) (\d+)$/.exec(c);
  test(`${what}: ${typed} (${lang})`, { concurrency: true }, async () => {
    const found = await (await page(lang)).search(typed);
    assert.equal(String(found[0]?.id), id, `found ${found.slice(0, 4).map((p) => `${p.full} (${p.id})`).join('; ') || 'nothing'}`);
  });
}
test('a short beginning brings well-known places', async () => { assert.ok((await (await page('en')).search('san')).slice(0, 6).some((p) => p.id === 5391959)); });
test('nothing is made up', async () => { assert.deepEqual(await (await page('en')).search('qqqzzz'), []); assert.deepEqual(await (await page('en')).search('  ,'), []); });
test('what is printed can be typed back', async () => {
  for (const lang of ['en', 'fr', 'ja', 'zh-Hans', 'ko', 'ar', 'th', 'sr-Latn']) {
    const x = await page(lang);
    for (const p of (await x.cities()).slice(0, 25)) for (const k of ['name', 'label', 'full']) assert.ok((await x.search(p[k])).some((r) => r.id === p.id), `${lang}: ${p[k]}`);
  }
});
test('the names of countries are read only when nothing else will do, and only in the alphabets typed', async () => {
  const asked = [], { get } = disk(), x = await open({ base: DATA, lang: 'en', fetch: (u, o) => { if (u.includes('/lands/')) asked.push(/lands\/(\w+)/.exec(u)[1]); return get(u, o); } });
  for (const q of ['paris', 'paris france', 'paris, texas', 'qqqzzz', 'london uk', '東京']) await x.search(q);
  assert.deepEqual(asked, []);
  await x.search('巴黎 法国'); await x.search('東京 日本国'); assert.deepEqual(asked, ['Hani']);
  assert.deepEqual((await x.search('paris texas')).map((p) => p.id), (await (await page('en')).search('paris texas')).map((p) => p.id));
});
test('a slip of the finger still finds the big place, after small ones that are called that', async () => { for (const [typed, id] of [['vinna', 2761369], ['indianopolis', 4259418]]) assert.ok((await (await page('en')).search(typed)).slice(0, 5).some((p) => p.id === id), typed); });
