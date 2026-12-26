// Cleaning a source's label down to the name: what goes, and what only looks as if it should.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typedJa, asSaid, choose, clean, hant, formerly, another, half, printed } from '../tools/choose.mjs';

const say = (tag, label, name = 'X', cc = 'XX', more = {}) => clean(label, tag, tag, { name, cc, labels: { en: name }, ...more });

test('words for what a place is are taken off', () => {
  for (const [tag, label, want, name, cc] of [
    ['es', 'Municipio de Tequila', 'Tequila'], ['fr', 'Sous-district de Longhua', 'Longhua'], ['en', 'Springfield, Illinois', 'Springfield'], ['de', 'Freiburg im Breisgau', 'Freiburg im Breisgau'],
    ['fa', 'تولوکا٬ استادو د مخیکو', 'تولوکا'], ['am', 'ጃክሰን፣ ሚሲሲፒ', 'ጃክሰን'], ['zh-Hans', '森林公园，奥克拉荷马州', '森林公园'], ['he', "דולות', ג'ורג'יה", "דולות'"], // every script has its own comma
    ['km', 'ទីក្រុងឡុង', 'ឡុង'], ['my', 'ရန်ကုန်မြို့', 'ရန်ကုန်'], ['lo', 'ເມືອງເອັບຊຳ', 'ເອັບຊຳ'], ['bo', 'ཕག་རི་གྲོང་རྡལ།', 'ཕག་རི'], ['zh-Hans', '梅里斯街道', '梅里斯', 'Meilisi', 'CN'], ['ja', '札幌市', '札幌', 'Sapporo', 'JP'],
    ['fr', "arrondissement d'Ōta", 'Ōta', 'Ōta', 'JP'], ['uk', 'Район Баоань', 'Баоань'], ['pt', 'Cidade de Xiaogan', 'Xiaogan', 'Xiaogan', 'CN'], ['ja', '光州広域市', '光州', 'Gwangju', 'KR'], ['ja', '世宗特別自治市', '世宗', 'Sejong', 'KR'], ['dz', 'ཤང་ཧའེ། རྒྱ་ནག། Shanghai', 'ཤང་ཧའེ'],
  ]) assert.equal(say(tag, label, name, cc), want, label);
});
test('words that are the name are left on', () => {
  for (const [tag, label, name, cc] of [
    ['en', 'Carson City', 'Carson City', 'US'], ['en', 'Johnson City', 'Johnson City', 'US'], ['ja', '四日市', 'Yokkaichi', 'JP'], ['ja', '廿日市', 'Hatsukaichi', 'JP'],
    ['es', 'Ciudad de Nutrias', 'Ciudad de Nutrias', 'VE'], ['es', 'Ciudad de México', 'Mexico City', 'MX'], ['es', 'Ciudad de las Estrellas', 'Zvyozdny Gorodok', 'RU'], ['pt', 'Cidade de Cockburn', 'Cockburn Town', 'TC'], ['pt', 'Cidade do Cabo', 'Cape Town', 'ZA'],
    ['km', 'ក្រុងទេព', 'Bangkok', 'TH'], ['lo', 'ເມືອງໄຊ', 'Muang Xay', 'LA'], ['bo', 'ཚྭ་མཚོའི་གྲོང་ཁྱེར', 'Salt Lake City', 'US'], ['sl', 'Novo mesto', 'Novo Mesto', 'SI'],
  ]) assert.equal(say(tag, label, name, cc), label);
});
test('where the sources disagree, the title of the article settles it', () => {
  const lang = { tag: 'hi', from: ['hi'], gn: ['hi'] }, place = { name: 'Kananga', cc: 'CD', links: 40, labels: { hi: 'म्वेने-डितू' }, alts: [['hi', 'कनांगा', false, false]] };
  assert.equal(choose(place, lang).name, 'म्वेने-डितू'); // as well known as this, the label is believed
  const told = choose({ ...place, titles: { hi: 'कनंगा' } }, lang);
  assert.equal(told.name, 'कनंगा'); assert.ok(told.sure); assert.ok(told.others.includes('म्वेने-डितू')); // still found by the other
  assert.equal(choose({ ...place, titles: { hi: 'कनंगा' }, fix: { hi: 'कनांगा' } }, lang).name, 'कनांगा'); // our own corrections come first
});
test('a word without a capital is not a name', () => {
  const at = (tag, label, name) => choose({ name, cc: 'FR', links: 40, labels: { [tag]: label }, alts: [] }, { tag, from: [tag], gn: [tag] })?.name ?? null;
  assert.equal(at('es', 'trueno', 'Tonnerre'), null); assert.equal(at('lb', 'love', 'Cartagena'), null);
  assert.equal(at('it', 'momax', 'Momax'), 'Momax'); assert.equal(at('ca', 'districte de Búzi', 'Búzi'), 'Búzi'); assert.equal(at('it', 'Dipartimento di Tengréla', 'Tengréla'), 'Tengréla');
  assert.equal(at('es', 'el Puerto de Santa María', 'El Puerto de Santa María'), 'El Puerto de Santa María'); assert.equal(at('ca', 'el Prat de Llobregat', 'El Prat de Llobregat'), 'el Prat de Llobregat'); // Catalan writes its article small, Spanish does not assert.equal(at('nb', '5. arrondissement', 'Paris 05'), '5. arrondissement');
});
test('what is not a name is left out', () => {
  for (const [tag, label] of [['uz', 'Andoza:Morogoro tumanlari'], ['ko', '초안:멘타갑'], ['gd', 'BR-RS'], ['br', 'village in Břeclav District of Czech Republic'], ['es', 'provincia en Indonesia']]) assert.equal(say(tag, label), null, label);
  assert.equal(say('fa', 'پترا|پترا'), 'پترا'); assert.equal(say('en', 'Village of Oak Creek'), 'Village of Oak Creek');
  assert.equal(say('id', 'Tоshkеnt', 'Tashkent', 'UZ'), 'Toshkent'); assert.equal(say('os', 'Даккæ', 'Dhaka', 'BD'), 'Даккӕ'); // Cyrillic letters in a Latin name, but not the other way round
  assert.equal(say('ky', 'Кepeтapo'), 'Керетаро'); assert.equal(say('cv', 'Сарăту'), 'Сарӑту'); assert.equal(say('kk', 'Регенсбург*'), 'Регенсбург'); assert.equal(say('ja', 'エイガ―'), 'エイガー');
  assert.equal(say('fa', 'استانبول', 'Istanbul', 'TR'), 'استانبول'); assert.equal(say('fa', 'استان کرمان', 'Kerman', 'IR'), null);
  assert.equal(say('ar', 'عَمَّان', 'Amman', 'JO'), 'عمّان');
});
test('each kind of Chinese has its own words', () => {
  const dubai = { name: 'Dubai', cc: 'AE', links: 200, labels: { 'zh-cn': '迪拜', 'zh-tw': '杜拜' }, titles: { zh: '杜拜' }, alts: [] };
  assert.equal(choose(dubai, { tag: 'zh-Hans', from: ['zh-cn', 'zh-hans', 'zh'], gn: ['zh'] }).name, '迪拜'); assert.equal(choose(dubai, { tag: 'zh-Hant', from: ['zh-tw', 'zh-hant', 'zh'], gn: ['zh'] }).name, '杜拜');
});
test('where there is only a municipality, the town is what it is called for', () => {
  const of = (tag, label, name) => choose({ name, cc: 'XX', links: 20, labels: { [tag]: label }, alts: [] }, { tag, from: [tag], gn: [tag] })?.name ?? null;
  assert.equal(of('ar', 'بلدية سولنا', 'Solna'), 'سولنا'); assert.equal(of('fa', 'دهستان اورنسه', 'Ourense'), 'اورنسه'); assert.equal(of('pl', 'Powiat gdański', 'Gdańsk'), null); assert.equal(of('ar', 'بلدية ستوكهولم', 'Solna'), null);
  assert.equal(say('ru', 'Пиу XII', 'Pio XII'), 'Пиу XII'); assert.equal(say('kk', 'Елaztіг', 'Elazığ'), null);
  assert.equal(of('ja', 'ビール/ビエンヌ', 'Biel/Bienne'), 'ビール/ビエンヌ');
});

test('a language with letters of its own is written in them', () => {
  assert.equal(say('ru', 'Moсква', 'Moscow'), 'Москва');
  assert.equal(say('os', 'Мæскуы', 'Moscow'), 'Мӕскуы');
  assert.equal(say('am', 'ሞግילev', 'Mahilioŭ'), null);
  assert.equal(say('hi', 'वापी INA', 'Vapi INA', 'IN'), 'वापी');
  assert.equal(say('ko', '워싱턴 D.C.', 'Washington', 'US'), '워싱턴 D.C.');
  assert.equal(say('ru', 'Александр III', 'Aleksandr III', 'RU'), 'Александр III');
});

test('the town, not its office', () => {
  assert.equal(say('de', 'Amphoe Ko Pha-ngan', 'Ko Pha Ngan', 'TH'), 'Ko Pha-ngan');
  assert.equal(say('sv', 'Desa Labuhanlalar', 'Labuhanlalar', 'ID'), 'Labuhanlalar');
  assert.equal(say('en', 'Desa Hilir', 'Desa Hilir', 'MY'), 'Desa Hilir');
});

test('names lent by the commune or province of the same name', () => {
  const p = { name: 'Bursa', ascii: 'Bursa', cc: 'TR', links: 90, labels: { cv: 'Бурса', tl: 'Lalawigan ng Bursa', ceb: 'Lalawigan sa Bursa', ml: 'ബർസ ജില്ല', zh: '布尔萨乡', yue: '布爾沙省' }, lent: new Set(['cv', 'tl', 'ceb', 'ml', 'zh', 'yue']) };
  const get = (tag, from = [tag]) => choose(p, { tag, from, gn: [tag] })?.name ?? null;
  assert.equal(get('cv'), 'Бурса'); assert.equal(get('tl'), 'Bursa'); assert.equal(get('ceb'), null); assert.equal(get('ml'), 'ബർസ'); assert.equal(get('yue'), null);
  assert.equal(get('zh-Hans', ['zh']), '布尔萨');
});

test('a Chinese town without the word for town, where GeoNames knows it so', () => {
  const zh = { tag: 'zh-Hans', from: ['zh'], gn: ['zh'] }, at = (label, ...alts) => choose({ name: 'X', cc: 'CN', links: 3, labels: { zh: label }, alts: alts.map((a) => ['zh', a, false, false]) }, zh).name;
  assert.equal(at('洛门镇', '洛门', '洛门镇'), '洛门');
  assert.equal(at('景德镇', '景德镇'), '景德镇');
});

test('Traditional Chinese: a name keeps its plain letters, and simplified ones are turned', () => {
  for (const [from, code, cc, to] of [
    ['巴拉瓜里', 'zh', 'PY', '巴拉瓜里'], ['巴拉瓜裏', 'zh-hk', 'PY', '巴拉瓜里'], ['平托', 'zh-cn', 'BR', '平托'], ['尚布雷', 'zh', 'BR', '尚布雷'], ['里奥夸尔托', 'zh', 'AR', '里奧夸爾托'],
    ['弗兰肯塔尔', 'zh-hant', 'DE', '弗蘭肯塔爾'], ['卡爾萨多', 'zh-tw', 'BR', '卡爾薩多'], ['乌斯怀亚', 'zh-hant', 'AR', '烏斯懷亞'], ['冲繩移住地', 'zh', 'BO', '沖繩移住地'], ['黎巴嫩峯', 'zh-hant', 'US', '黎巴嫩峰'],
    ['松江', 'zh', 'CN', '松江'], ['布尔津', 'zh', 'CN', '布爾津'], ['裏海城', 'zh-tw', 'IR', '裏海城'], ['臺北', 'zh-tw', 'TW', '臺北'], ['台中', 'zh-tw', 'TW', '台中'], ['沙埔裏', 'zh-hk', 'HK', '沙埔裏'], ['勐海', 'zh-hant', 'CN', '勐海'], ['靈巖', 'zh-hant', 'KR', '靈巖'], ['騰衝', 'zh-hant', 'CN', '騰衝'], ['澱山湖鎮', 'zh-hant', 'CN', '澱山湖鎮'], ['道裏區', 'zh-hant', 'CN', '道里區'],
    ['圣保', 'zh-hant', 'ES', '聖保'], ['阿杰罗拉', 'zh', 'IT', '阿傑羅拉'], ['庄他武里', 'zh-hant', 'TH', '莊他武里'], ['丰南區', 'zh-hant', 'CN', '豐南區'], ['云溪', 'zh', 'CN', '雲溪'], ['林區因宁', 'zh-hk', 'DE', '林區因寧'],
    ['新庄', 'zh-tw', 'TW', '新庄'], ['新庄', 'zh-hant', 'JP', '新庄'], // theirs to write as they do
  ]) assert.equal(hant(from, code, cc), to);
});

test('Persian and Urdu names without the words for what a place is', () => {
  const of = (tag, raw, name, cc) => clean(raw, tag, tag, { name, cc });
  assert.equal(of('fa', 'ناحیه المفتاح', 'Al Miftāḩ', 'YE'), 'المفتاح'); assert.equal(of('fa', 'روهربرگ-آنهالت', 'Rohrberg', 'DE'), 'روهربرگ');
  assert.equal(of('fa', 'منطقه ۱۰ پاریس', 'Paris 10 Entrepôt', 'FR'), 'منطقه ۱۰ پاریس'); assert.equal(of('fa', 'روستای آتافو', 'Atafu Village', 'TK'), 'روستای آتافو');
  assert.equal(of('ur', 'کامبوئی بلدیہ', 'Cambuí', 'BR'), 'کامبوئی'); assert.equal(of('ur', 'رورل میونسپلٹی آف ہیڈنگلی', 'Headingley', 'CA'), 'ہیڈنگلی');
  assert.equal(of('ur', 'سوپ موئیضلع', 'Sop Moei', 'TH'), 'سوپ موئی'); assert.equal(of('ur', 'چاپچال شیبے خود مختار', 'Chapchal', 'CN'), 'چاپچال');
  assert.equal(of('ur', 'گل شہر', 'Gülşehir', 'TR'), 'گل شہر'); // the town is called so
  assert.equal(of('ur', 'چالیس گاؤں', 'Chālīsgaon', 'IN'), 'چالیس گاؤں');
  assert.equal(of('ur', 'نووا گاؤں', 'Morigaon', 'IN'), 'نووا گاؤں'); // what is left must sound like the place
});

test('A name keeps the parts that are its own', () => {
  const of = (tag, raw, name, cc) => clean(raw, tag, tag, { name, cc });
  assert.equal(of('fa', 'فورت، میچل', 'Fort Mitchell', 'US'), 'فورت میچل'); assert.equal(of('fa', 'سس، اروگوئه', 'Sauce', 'UY'), 'سس');
  assert.equal(of('ur', 'تیرا نووا، باہیا', 'Terra Nova', 'BR'), 'تیرا نووا');
  assert.equal(of('fa', 'شهرک صدر', 'Sadr City', 'IQ'), 'شهرک صدر'); assert.equal(of('fa', 'شهر رم', 'Rome', 'IT'), 'رم');
  assert.equal(of('ur', 'اسکی شہر', 'Eskişehir', 'TR'), 'اسکی شہر'); assert.equal(of('ur', 'روم شہر', 'Rome', 'IT'), 'روم');
  const moved = choose({ name: 'Dos Aguas', cc: 'ES', links: 20, labels: { fa: 'ال پالمار' }, fix: { fa: 'دس آگواس' } }, { tag: 'fa', from: ['fa'], gn: ['fa'] });
  assert.deepEqual([moved.name, moved.others], ['دس آگواس', []]);
  const p = { name: 'Boyne City', cc: 'US', links: 20, labels: { fa: 'بوین' }, titles: { fa: 'بوین سیتی' } }, fa = { tag: 'fa', from: ['fa'], gn: ['fa'] };
  assert.equal(choose(p, fa).name, 'بوین سیتی'); assert.equal(choose({ ...p, name: 'Boyne' }, fa).name, 'بوین');
  const terra = { name: 'Terra Nova', cc: 'BR', links: 20, labels: { ur: 'تیرا نووا' }, titles: { ur: 'تیرا نووا باہیا' } };
  assert.equal(choose(terra, { tag: 'ur', from: ['ur'], gn: ['ur'] }).name, 'تیرا نووا'); assert.equal(of('fa', 'شهر کاکبرن', 'City of Cockburn', 'AU'), 'کاکبرن');
});

test("A word for the kind of place, in another language or another's, is not part of the name", () => {
  for (const [tag, label, want, name, cc] of [
    ['nl', 'Budaka District', 'Budaka', 'Budaka', 'UG'], ['id', 'Subdistrik Yutan', 'Yutan', 'Yutan', 'CN'], ['id', 'Kangbao County', 'Kangbao', 'Kangbao', 'CN'], ['nl', 'Ruoqiang Town', 'Ruoqiang', 'Ruoqiang', 'CN'],
    ['sv', 'Licha Zhen', 'Licha', 'Licha', 'CN'], ['ca', 'Comtat de Kilju', 'Kilju', 'Kilju', 'KP'], ['es', 'Çubuklu Mahallesi', 'Çubuklu', 'Çubuklu', 'TR'], ['et', 'OBEC SMIDARY', 'Smidary', 'Smidary', 'CZ'],
    ['hi', 'ओर्डोस सिटी', 'ओर्डोस', 'Ordos', 'CN'], ['bn', 'কিরা টাউন', 'কিরা', 'Kira', 'UG'], ['he', 'מחוז גדאג', 'גדאג', 'Gadag', 'IN'], ['ko', '펀다운 타운', '펀다운', 'Ferndown', 'GB'], ['tt', 'Нионо каласы', 'Нионо', 'Niono', 'ML'],
    ['lv', 'Ota īpašais rajons', 'Ota', 'Ōta', 'JP'], ['sc', 'distretto de Natore', 'Natore', 'Natore', 'BD'], ['mt', "Distrett ta' Hulan", 'Hulan', 'Hulan', 'CN'],
    ['zh-Hans', '奥孔加特区', '奥孔加特', 'Ocongate', 'PE'], ['zh-Hans', '富贵特区', '富贵', 'Phú Quý', 'VN'], ['ja', 'シャラク地区', 'シャラク', 'Shahrak', 'AF'], ['my', 'ခရမ်းမြို့နယ်', 'ခရမ်း', 'Kayan', 'MM'],
    ['nn', 'Sundbybergs kommun', 'Sundbyberg', 'Sundbyberg', 'SE'], ['nl', 'Opština Prijepolje', 'Prijepolje', 'Prijepolje', 'RS'], ['es', 'Municipio Tovar', 'Tovar', 'Tovar', 'VE'], ['it', 'Contea autonoma manciù e mongola di Weichang', 'Weichang', 'Weichang', 'CN'],
    ['ja', 'ベラ・デパルタメント', 'ベラ', 'Vera', 'AR'], ['ja', 'サン・サルバドル・デパルタメント', 'サン・サルバドル', 'San Salvador', 'AR'], ['hi', 'सीसाकेत प्रान्त', 'सीसाकेत', 'Si Sa Ket', 'TH'], ['de', 'Gouvernement Hawalli', 'Hawalli', 'Ḩawallī', 'KW'],
    ['ja', 'セントラル・コースト・カウンシル', 'セントラル・コースト', 'Central Coast', 'AU'], ['he', 'מועצת סנטרל קוסט', 'סנטרל קוסט', 'Central Coast', 'AU'], ['th', 'เทศบาลเรเซน', 'เรเซน', 'Resen', 'MK'], ['ml', 'മഗുര ജില്ല', 'മഗുര', 'Magura', 'BD'],
    ['vi', 'Quận Budaka', 'Budaka', 'Budaka', 'UG'], ['be', 'абшчына Долевац', 'Долевац', 'Doljevac', 'RS'], ['uk', 'станиця Казанська', 'Казанська', 'Kazanskaya', 'RU'], ['el', 'δήμος της Δανδερυδς', null, 'Danderyd', 'SE'],
    ['de', 'City of London', 'City of London', 'City of London', 'GB'], ['en', 'Council', 'Council', 'Council', 'US'], ['ru', 'имени Оразова', 'имени Оразова', 'Orazow', 'TM'], ['nl', 'villa Paula de Sarmiento', 'Villa Paula de Sarmiento', 'Villa Paula de Sarmiento', 'AR'],
    ['tr', "Le'an County", null, 'Aoxi', 'CN'], ['nl', 'Wanli District', null, 'Zhaoxian', 'CN'], // the county a town is in
    ['fr', 'Fan Xian', 'Fan Xian', 'Fan Xian', 'CN'], ['fr', 'Xia Zhen', 'Xia Zhen', 'Xiazhen', 'CN'], ['nl', 'Carson City', 'Carson City', 'Carson City', 'US'], ['de', 'Orange Walk Town', 'Orange Walk Town', 'Orange Walk', 'BZ'],
    ['bn', 'জর্জ টাউন', 'জর্জ টাউন', 'Georgetown', 'GY'], ['ps', 'د شمالي ھيل کلي', 'د شمالي ھيل کلي', 'North Hill Village', 'AI'],
  ]) assert.equal(say(tag, label, name, cc), want, `${tag} ${label}`);
});

test('A label for the district, or one that ends by saying where, gives the name if it holds it', () => {
  const at = (tag, label, name, cc, more = {}) => choose({ name, cc, links: 9, labels: { [tag]: label }, ...more }, { tag, from: [tag], gn: [tag] })?.name ?? null, kinds = (tag, ...w) => ({ regionKinds: { [tag]: new Set(w) } });
  assert.equal(at('tr', 'Yengisar İlçesi', 'Yengisar', 'CN'), 'Yengisar'); assert.equal(at('mn', 'Хэнам-гүнь', 'Haenam', 'KR'), 'Хэнам'); assert.equal(at('uk', 'Спарта Тауншип', 'Sparta', 'US'), 'Спарта');
  assert.equal(at('en', 'Yamansu Kyrgyz Ethnic', 'Yamansu', 'CN'), 'Yamansu'); assert.equal(at('en', 'Lungmar township', 'Lungmar', 'CN'), 'Lungmar');
  assert.equal(at('ka', 'სლივნიცის თემი', 'Slivnitsa', 'BG'), null); assert.equal(at('fi', 'Wisen piirikunta', 'Wise', 'US'), null); assert.equal(at('sv', 'Komuna e Cakranit', 'Cakran', 'AL'), null); assert.equal(at('lv', 'Ntoroko distrikts', 'Ntoroko', 'UG'), 'Ntoroko');
  assert.equal(at('nn', 'Warkworth på New Zealand', 'Warkworth', 'NZ'), 'Warkworth'); assert.equal(at('en', 'Gefyroudi Serron', 'Gefyroúdi', 'GR'), 'Gefyroudi'); assert.equal(at('hi', 'अदाची -कू', 'Adachi', 'JP'), 'अदाची');
  assert.equal(at('ar', 'هيدا غيفو', 'Hida', 'JP', { regionLabels: { ar: 'غيفو' } }), 'هيدا'); assert.equal(at('ar', 'سونغ نيجيريا', 'Song', 'NG', { landLabels: { ar: 'نيجيريا' } }), 'سونغ');
  assert.equal(at('es', 'Santiago de Chile', 'Santiago', 'CL', { landLabels: { es: 'Chile' } }), 'Santiago de Chile'); assert.equal(at('de', 'Washington D.C.', 'Washington', 'US', { regionLabels: { de: 'Washington D.C.' } }), 'Washington D.C.');
  assert.equal(at('si', 'මාලි ප්රාන්තය', 'Mali', 'GN', kinds('si', 'ප්රාන්තය')), 'මාලි'); assert.equal(at('et', 'Tokati provints', 'Tokat', 'TR', kinds('et', 'provints')), null); assert.equal(at('et', 'Tokat provints', 'Tokat', 'TR', kinds('et', 'provints')), 'Tokat');
  assert.equal(at('ka', 'პარიზის XIII რაიონი', 'Paris 13 Gobelins', 'FR'), 'პარიზის XIII რაიონი'); assert.equal(at('et', "Scarborough' ringkond", 'Scarborough', 'GB', kinds('et', 'ringkond')), 'Scarborough');
  assert.equal(at('si', 'කොමෙන්දොදෝර් එලයස් පිනා', 'Comendador', 'DO', { regionLabels: { si: 'එලයස් පිනා' } }), 'කොමෙන්දොදෝර්');
  assert.equal(at('jv', 'Bajanegara', 'Bojonegoro', 'ID', { titles: { jv: 'Kabupatèn Bojanegara' } }), 'Bajanegara'); assert.equal(at('tr', 'Canar Province', 'Cañar', 'EC', { titles: { tr: 'Cañar' }, ...kinds('tr', 'Province') }), 'Cañar');
  assert.equal(at('su', 'Kabupatén Pandéglang', 'Pandeglang', 'ID'), 'Pandéglang');
  for (const [tag, label, name, cc, want] of [["kk", "Түнэл сум", "Bulag", "MN", "Түнэл"], ["kk", "Вилладж оф Гудрич", "Goodrich", "US", "Гудрич"], ["kk", "Атафу ауылы", "Atafu Village", "TK", "Атафу ауылы"], ["fr", "kabupaten de Sambas", "Sambas", "ID", "Sambas"], ["fr", "Xian autonome hani et yi de Ning'er", "Ning’er", "CN", "Ning'er"], ["ha", "Gardner Il", "Gardner", "US", "Gardner"], ["sq", "Bol sie Kajbicy", "Bol’shiye Kaybitsy", "RU", null], ["sq", "Rostovi mbi Don", "Rostov-on-Don", "RU", "Rostovi mbi Don"], ["sq", "E Çairit", "Čair", "MK", null], ["he", "קרב דורמאן", "Dormans", "FR", "דורמאן"], ["uz", "Donetsk viloyati", "Sofiyivka", "UA", null], ["ko", "산자쯔 만족 향", "Sanjiazi", "CN", "산자쯔"], ["ko", "저우장 진", "Zhouzhuang", "CN", "저우장"], ["en", "Jili Town", "Huangjingba", "CN", "Jili"], ["ms", "Kota Kupang", "Kupang", "ID", "Kupang"], ["ms", "Kota Bharu", "Kota Bharu", "MY", "Kota Bharu"], ["uk", "Ешань-Їський автономний повіт", "Shuangjiang", "CN", "Ешань"], ["cs", "Obština Dupnica", "Dupnitsa", "BG", "Dupnica"], ["eu", "Galax city", "Galax", "US", "Galax"], ["sd", "حلب شهر", "Aleppo", "SY", "حلب"], ["rw", "Umurenge wa Shangi", "Shangi", "RW", "Shangi"], ["tr", "Poskam İlçesi", "Zepu", "CN", "Poskam"]]) assert.equal(at(tag, label, name, cc), want, label);
  for (const [tag, label, name, cc, want] of [["sk", "Bratislava – mestská časť Petržalka", "Petržalka", "SK", "Petržalka"], ["sv", "S:t Michel", "Mikkeli", "FI", "S:t Michel"], ["vi", "Phan Rang – Tháp Chàm", "Phan Rang-Tháp Chàm", "VN", "Phan Rang-Tháp Chàm"], ["ru", "Бо-Бассен — Роз-Хилл", "Beau Bassin-Rose Hill", "MU", "Бо-Бассен — Роз-Хилл"], ["fr", "Smithville – North Scituate", "North Scituate", "US", "North Scituate"], ["uk", "Марль (Північний Рейн — Вестфалія)", "Marl", "DE", "Марль"], ["ne", "समरकन्द – संस्कृतिको चौबाटो", "Samarkand", "UZ", "समरकन्द"], ["bg", "Дробета – Турну Северин", "Drobeta-Turnu Severin", "RO", "Дробета-Турну Северин"]]) assert.equal(at(tag, label, name, cc), want, label); // cut at a dash or a colon
  assert.equal(at('pl', 'Chartum Północny', 'Khartoum North', 'SD', kinds('pl', 'Północny')), 'Chartum Północny'); assert.equal(at('id', 'Mantingan Tengah', 'Mantingantengah', 'ID', { regionLabels: { id: 'Jawa Tengah' } }), 'Mantingan Tengah');
});

test('Greek letters that only look right are put right, and what is cut short is no name', () => {
  assert.equal(say('ru', 'Карοти', 'Karotí', 'GR'), 'Кароти'); assert.equal(say('ru', 'Нэοс Скοпοс', 'Néos Skopós', 'GR'), null);
  assert.equal(say('en', 'Monastιraki', 'Monastiráki', 'GR'), 'Monastiraki'); assert.equal(say('ak', 'Kalgεri', 'Calgary', 'CA'), 'Kalgɛri'); // the letter of Twi, not the Greek one
  assert.notEqual(say('ku', 'parêzgeha Matanzasê', 'Matanzas', 'CU'), 'Matanzasê');
  assert.equal(say('nb', 'M`Sila', "M'Sila", 'DZ'), "M'Sila"); assert.equal(say('ku', 'Sant&', "Sant'Omobono Terme", 'IT'), null); assert.equal(say('tk', 'Har\u00adkiw', 'Kharkiv', 'UA'), 'Harkiw');
});

test('A state, a station or a battle is not the town', () => {
  for (const [tag, label, want, name, cc] of [
    ['zh-Hans', '堪萨斯州', null, 'Burlingame', 'US'], ['zh-Hans', '罗德岛州纳拉甘西特', '纳拉甘西特', 'Narragansett', 'US'], ['zh-Hans', '马里兰州奥尔尼', '奥尔尼', 'Olney', 'US'], ['ja', 'オハイオ州ニューフィラデルフィア', 'ニューフィラデルフィア', 'New Philadelphia', 'US'],
    ['ja', 'コシュタ駅', 'コシュタ', 'Kårsta', 'SE'], ['zh-Hans', '泰勒凯比尔之战', '泰勒凯比尔', 'Tell el Kebir', 'EG'], ['zh-Hans', '马达加斯加之战', null, 'Roscommon', 'IE'],
    ['zh-Hans', '皮奥伊州圣若昂', '皮奥伊州圣若昂', 'São João do Piauí', 'BR'], ['zh-Hans', '瓦拉达里斯州长', '瓦拉达里斯州长', 'Governador Valadares', 'BR'], ['zh-Hans', '科罗尔州', '科罗尔州', 'Koror', 'PW'], ['zh-Hans', '皮奥伊州卡雅泽拉斯', '皮奥伊州卡雅泽拉斯', 'Cajazeiras do Piauí', 'BR'], ['zh-Hans', '戈亚斯州弗洛里斯', '戈亚斯州弗洛里斯', 'Flores de Goiás', 'BR'], ['zh-Hans', '大学站', '大学站', 'College Station', 'US'], ['zh-Hans', '广州', '广州', 'Guangzhou', 'CN'],
  ]) assert.equal(say(tag, label, name, cc), want, label);
});

test('Kansas City is not Kansas', () => {
  const p = { name: 'Kansas City', cc: 'US', links: 30, labels: { en: 'Kansas City', id: 'Kota Kansas' } }, id = { tag: 'id', from: ['id'], gn: ['id'] };
  assert.equal(say('vi', 'Thành phố Pearl', 'Pearl City', 'US'), 'Thành phố Pearl'); assert.equal(say('vi', 'Thành phố Huế', 'Huế', 'VN'), 'Huế');
  assert.equal(say('tl', 'Lungsod ng Kansas', 'Kansas City', 'US'), 'Lungsod ng Kansas'); assert.equal(say('tl', 'Lungsod ng Cebu', 'Cebu City', 'PH'), 'Cebu'); assert.equal(say('id', 'Kota Paris', 'Paris', 'FR'), 'Paris');
  assert.equal(choose({ ...p, titles: { id: 'Kansas City' } }, id).name, 'Kansas City'); assert.equal(choose(p, id).name, 'Kota Kansas');
  const lake = { name: 'Lake City', cc: 'US', links: 12, labels: { vi: 'Thành phố Lake' }, alts: [['vi', 'Lake City', 0, 0]] }, vi = { tag: 'vi', from: ['vi'], gn: ['vi'] };
  assert.equal(choose(lake, vi).name, 'Lake City'); assert.equal(choose({ ...lake, name: 'New York City', links: 300, labels: { vi: 'Thành phố New York' }, alts: [] }, vi).name, 'Thành phố New York');
  assert.equal(choose({ ...p, name: 'Johnson City', labels: { id: 'Johnson' }, titles: { id: 'Johnson City, Tennessee' } }, id).name, 'Johnson City');
});

test('an Arabic name for a town leaves off the word for its district', () => {
  assert.equal(say('ar', 'عزلة شبام', 'Shibām', 'YE'), 'شبام'); assert.equal(say('ar', 'لواء ناعور', 'Nā‘ūr', 'JO'), 'ناعور'); assert.equal(say('ar', 'خربة غزالة', 'Khirbat Ghazālah', 'SY'), 'خربة غزالة');
});

test('in Japanese the article says how a name is divided', () => {
  const p = { name: 'San Diego', cc: 'US', links: 164, labels: { ja: 'サン・ディエゴ' }, titles: { ja: 'サンディエゴ' } }, ja = { tag: 'ja', from: ['ja'], gn: ['ja'] };
  assert.equal(choose(p, ja).name, 'サンディエゴ'); assert.equal(choose({ ...p, name: 'The Hague', cc: 'NL', labels: { ja: 'デン・ハーグ' }, titles: { ja: 'デン・ハーグ' } }, ja).name, 'デン・ハーグ');
});

test('a place that was renamed is not shown under its old name, in any spelling', () => {
  const p = { name: 'Sheptytskyi', cc: 'UA', links: 52, was: ['Червоноград'], labels: { ca: 'Txervonohrad', ja: 'チェルヴォノフラード', fr: 'Tchervonohrad', uk: 'Шептицький' }, titles: { fr: 'Cheptytsky (ville)' }, alts: [['de', 'Tscherwonohrad', true], ['de', 'Scheptyzkyj', false]] };
  const of = (tag, q = p) => choose(q, { tag, from: [tag], gn: [tag] })?.name;
  assert.equal(of('ca'), undefined); assert.equal(of('ja'), undefined); assert.equal(of('fr'), 'Cheptytsky'); assert.equal(of('de'), 'Scheptyzkyj'); assert.equal(of('uk'), 'Шептицький');
  assert.equal(of('ca', { ...p, was: undefined }), 'Txervonohrad'); assert.equal(of('ca', { ...p, fix: { ca: 'Xeptitski' } }), 'Xeptitski');
  const city = { name: 'Xiangyang', cc: 'CN', was: ['Xiangfan'] }, stale = { name: 'Maloyaroslavets Pershyy', cc: 'UA', was: ['Малоярославець Перший'] };
  assert.ok(formerly('Xiangfan', 'nb', city) && !formerly('Xiangyang', 'nb', city) && !formerly('Сянъян', 'ru', city)); assert.ok(formerly('Малоярославец Первый', 'ru', stale) || formerly('Maloyaroslavets Pershyi', 'en', stale));
  assert.ok(formerly('Червоноград', 'ru', p) && !formerly('Шептицкий', 'ru', p) && !formerly('Червоноград', 'ru', { ...p, was: undefined }));
});

test('a village is not called a village, nor a town by its council', () => {
  const at = (name, cc) => ({ name, cc });
  assert.equal(asSaid('ភូមិ កោះសំរោង', 'km', at('Kaoh Samraong', 'KH')), 'កោះសំរោង'); assert.equal(asSaid('घोराही उपमहानगरपालिका', 'ne', at('Ghorahi', 'NP')), 'घोराही');
  assert.equal(asSaid('അഴിയൂർ ഗ്രാമപഞ്ചായത്ത്', 'ml', at('Azhiyūr', 'IN')), 'അഴിയൂർ'); assert.equal(asSaid('ແຂວງອັດຕະປື', 'lo', at('Attapeu', 'LA')), 'ອັດຕະປື'); assert.equal(asSaid('Ҷамоати Ванҷ', 'tg', at('Vanj', 'TJ')), 'Ванҷ');
  assert.equal(asSaid('علائين', 'fa', at('Shahrak-e ‘Alā’īn', 'IR')), 'علائین');
});
test('a district is not called one, and a Czech village goes without its neighbour', () => {
  for (const [tag, label, want, name, cc] of [
    ['da', 'Luquan-distriktet', 'Luquan', 'Luquan', 'CN'], ['sv', 'Luquandistriktet', 'Luquan', 'Luquan', 'CN'], ['tl', 'Lalawigan ng Bukidnon', 'Bukidnon', 'Bukidnon', 'PH'], ['th', 'เทศมณฑลโมฮาวี', 'โมฮาวี', 'Mohave', 'US'], ['lo', 'ຈັງຫວັດລຳປາງ', 'ລຳປາງ', 'Lampang', 'TH'],
    ['de', 'Petrovice u Chabařovic', 'Petrovice', 'Petrovice', 'CZ'], ['cs', 'Petrovice u Chabařovic', 'Petrovice u Chabařovic', 'Petrovice', 'CZ'], ['de', 'Ústí nad Labem', 'Ústí nad Labem', 'Ústí nad Labem', 'CZ'],
  ]) assert.equal(say(tag, label, name, cc), want, label);
});
test("a village hasn't got the Turkish or Serbian name of a namesake far away", () => {
  const at = (a1, more) => ({ name: 'Satu Nou', cc: 'RO', a1, ...more });
  assert.ok(another('Ново село', 'sr', at('04')) && !another('Ново село', 'sr', at('36')) && !another('Сату Ноу', 'sr', at('04')) && !another('Ново село', 'mk', at('04')));
  assert.ok(!another('Vilagoş', 'tr', { name: 'Şiria', cc: 'RO', a1: '02', labels: { hu: 'Világos' } }) && !another('X', 'tr', { name: 'X' }) && !another('X', 'xx', { name: 'X' }));
});
test('a Hawaiian name for a town far away needs an article', () => {
  const haw = (p) => choose({ links: 40, ...p }, { tag: 'haw', from: ['haw'], gn: ['haw'] })?.name;
  assert.equal(haw({ name: 'Tutayev', cc: 'RU', labels: { haw: 'Kukaleʻmō' } }), undefined); assert.equal(haw({ name: 'Moscow', cc: 'RU', labels: { haw: 'Mokekao' }, titles: { haw: 'Mokekao' } }), 'Mokekao');
  assert.equal(haw({ name: 'Peresvet', cc: 'RU', labels: { haw: 'Peresvet' } }), 'Peresvet'); assert.equal(haw({ name: 'Key West', cc: 'US', labels: { haw: 'Kī-komohana' } }), 'Kī-komohana');
});
test('two names in one are taken apart', () => {
  assert.equal(half('Urduña / Orduña', 'Orduña', ['Urduña']), 'Orduña'); assert.equal(half('Beseit / Beceite', undefined, ['Beseit', 'Bezeit']), 'Beceite'); assert.equal(half('Valle di Casies - Gsies', undefined, ['Gsies']), 'Valle di Casies');
  assert.equal(half('Luson - Luesen', 'Luson', ['Lüsen']), 'Luson'); assert.equal(half('Walheim - Hahn', undefined, []), 'Walheim - Hahn'); assert.equal(half('Baden-Baden', 'Baden-Baden', []), 'Baden-Baden');
});
test('a Greek town without the island it is on', () => {
  const el = (s, name) => asSaid(s, 'el', { name, cc: 'GR' });
  assert.equal(el('Αμπελάκια Σαλαμίνας', 'Ampelákia'), 'Αμπελάκια'); assert.equal(el('Άγιος Κήρυκος Ικαρίας', 'Agios Kirykos'), 'Άγιος Κήρυκος');
  assert.equal(el('Χώρα Αμοργού', 'Amorgós'), 'Χώρα Αμοργού'); assert.equal(el('Μακρύ Γιαλός', 'Makry-Gialos'), 'Μακρύ Γιαλός');
});
test('letters that cannot follow each other are a slip: one doubled is mended, the rest is no name', () => {
  assert.equal(say('bn', 'ইজুু', 'Izu', 'JP'), 'ইজু'); assert.equal(say('hi', 'काापुकू', 'Caapucú', 'PY'), 'कापुकू'); assert.equal(say('hi', 'नेपीडा\u0945', 'Nay Pyi Taw', 'MM'), 'नेपीड\u0949');
  for (const [l, s, name] of [['bn', 'জারাগোুয়া ডো সোল', 'Jaraguá do Sul'], ['kn', 'ಅರ್ಮವಿ್', 'Armavir'], ['hi', 'ुंगुटुरु', 'Unguturu'], ['bn', 'লা্ভাল', 'Laval']]) assert.equal(say(l, s, name), null, s);
  for (const [l, s, name] of [['bn', 'অ্যান্টওয়ার্প', 'Antwerp'], ['hi', 'पश्चिम', 'Pashchim'], ['ml', 'പാലക്കാട്', 'Palakkad'], ['ml', 'തൃശ്ശൂരു്', 'Thrissur'], ['si', 'ශ්‍රී ජයවර්ධනපුර', 'Sri Jayawardenepura'], ['ta', 'சென்னை', 'Chennai']]) assert.equal(say(l, s, name), s, s);
});
test('a ward of Tokyo, a street office in China and an alias in a census', () => {
  assert.equal(say('te', 'అడాచి-కు', 'Adachi', 'JP'), 'అడాచి'); assert.equal(say('ar', 'كاميغيو-كو', 'Kamigyō-ku', 'JP'), 'كاميغيو-كو');
  assert.equal(say('ja', '東海街道', 'Donghai', 'CN'), '東海'); assert.equal(say('ja', '盛家壩鄉', 'Shengjiaba', 'CN'), '盛家壩郷'); assert.equal(say('ja', '洛門鎮', 'Luomen', 'CN'), '洛門鎮');
  assert.equal(say('vi', 'Roshan Pura alias Dichaon Khurd', 'Roshanpura', 'IN'), 'Roshan Pura');
});

test('the English label of a region is not its name in another language', () => {
  const region = (code, name, more) => ({ code, cc: code.slice(0, 2), name, area: true, labels: {}, ...more });
  assert.equal(clean('Kémo Prefecture', 'da', 'da', region('CF.06', 'Kémo')), 'Kémo');
  assert.equal(clean('Eastern Province', 'da', 'da', region('SA.06', 'Eastern Province')), null);
  assert.equal(clean('Central Province', 'da', 'da', region('ZM.02', 'Central')), 'Central Province'); // English is spoken there
  assert.equal(clean('Free State', 'fo', 'fo', region('ZA.03', 'Free State')), 'Free State');
  assert.equal(clean('Wallonische Region', 'de', 'de', region('BE.WAL', 'Wallonia')), 'Wallonische Region');
  assert.equal(clean("Tul'skaya Oblast'", 'ceb', 'ceb', region('RU.76', 'Tula Oblast')), null); // Russian, letter by letter
  assert.equal(clean('Muḩāfaz̧at Dumyāţ', 'ceb', 'ceb', region('EG.20', 'Damietta')), null);
  assert.equal(clean('Muhafazat Maskat', 'pl', 'pl', region('OM.06', 'Muscat')), 'Muhafazat Maskat'); // Polish has the word
  assert.equal(clean('Changwat Trat', 'nl', 'nl', region('TH.49', 'Trat')), 'Trat');
  assert.equal(clean('Qusar Rayonu', 'sv', 'sv', region('AZ.44', 'Qusar District')), 'Qusar');
  assert.equal(clean('Kusar Rayonu', 'tr', 'tr', region('AZ.44', 'Qusar District')), 'Kusar Rayonu');
  assert.equal(clean('Fujian', 'nl', 'nl', region('CN.07', 'Fujian')), 'Fujian');
  assert.equal(clean('Silesian Voivodeship', 'cy', 'cy', region('PL.83', 'Silesia')), null);
  assert.equal(clean('Nimba County', 'de', 'de', region('LR.09', 'Nimba', { titles: { de: 'Nimba County' } })), 'Nimba County'); // the title of its article
  assert.equal(clean('Bukhara Region', 'en', 'en', region('UZ.02', 'Bukhara')), 'Bukhara Region');
});

test('Sinhala letters are joined where Sinhala joins them', () => {
  assert.equal(say('si', 'දිස්ත්රික්කය'), 'දිස්ත්\u200dරික්කය');
  assert.equal(say('si', 'ශ්රී ජයවර්ධනපුර'), 'ශ්\u200dරී ජයවර්ධනපුර');
  assert.equal(say('si', 'ප්\u200dරාන්තය'), 'ප්\u200dරාන්තය');
  assert.equal(say('si', 'බහ්රේන්'), 'බහ්රේන්');
  // the state's name still comes off, however it is typed
  assert.equal(say('si', 'ක්රස් ඇල්ටා රියෝ ග්රන්ඩේ ඩු සල්', 'Cruz Alta', 'BR', { regionLabels: { si: 'රියෝ ග්රන්ඩේ ඩු සල්' } }), 'ක්\u200dරස් ඇල්ටා');
});

test('A name is in the letters of its language', () => {
  // typed on a neighbour's keyboard: mended
  assert.equal(say('ar', 'کوترال کو'), 'كوترال كو');
  assert.equal(say('ar', 'موسی'), 'موسى');
  assert.equal(say('ur', 'سبته'), 'سبتہ');
  assert.equal(say('ckb', 'ماسايا'), 'ماسایا');
  assert.equal(say('he', 'פַּרָל'), 'פרל');
  assert.equal(say('ce', 'ШаІмин-Юрт'), 'ШаӀмин-Юрт');
  assert.equal(say('kk', 'Чолпо́н-Ата́'), 'Чолпон-Ата');
  assert.equal(say('kn', 'ಪ್ರಾ೦ತ'), 'ಪ್ರಾಂತ');
  // another language's: dropped
  for (const [tag, name] of [['ru', 'Сен-Жан-ла-Потрі'], ['bg', 'Сангачалы'], ['sr', 'Кременець'], ['be', 'Наихати'], ['uk', 'Одунпазары'], ['tt', 'Форт-Єйтс'], ['hi', 'पампас']]) assert.equal(say(tag, name), null);
  assert.equal(say('ab', 'Џуба'), 'Џуба'); // which has the letter
  assert.equal(say('ur', 'ماریانا پیمینتەل'), null);
});

test('a page that spells the Caucasian Ӏ counts for more than a list that has a Latin I', () => {
  const ce = { tag: 'ce', from: ['ce'], gn: ['ce'] }, khankala = { name: 'Khankala', cc: 'RU', links: 20, labels: { ce: 'ХьангIала' }, alts: [] };
  assert.equal(choose(khankala, ce).name, 'ХьангӀала');
  assert.equal(choose({ ...khankala, titles: { ce: 'Хан-ГӀала' } }, ce).name, 'Хан-ГӀала');
});

test('stray signs in a name', () => {
  assert.equal(say('it', 'Kam"janka', 'Kamyanka', 'UA'), "Kam'janka");
  assert.equal(say('en', 'Saint‐Joseph‐de‐Sorel', 'Saint-Joseph-de-Sorel', 'CA'), 'Saint-Joseph-de-Sorel');
  assert.equal(say('pms', 'BrisgÃ³via', 'Breisgau', 'DE'), 'Brisgóvia');
  assert.equal(say('gl', 'Doboj - Дoбoј', 'Doboj', 'BA'), 'Doboj'); assert.equal(say('es', 'Тахе', 'Tahe', 'CN'), null);
  assert.equal(say('tr', 'Br√≥s', 'Brozzo', 'IT'), null);
  assert.equal(say('ht', '† Central High', 'Central High', 'US'), 'Central High');
  assert.equal(say('he', 'ניל"י', 'Nili', 'IL'), 'ניל"י'); // an abbreviation, which Hebrew marks so
});

test('French saints a program spelled in Urdu', () => {
  assert.equal(say('ur', 'سینٹ-نظارے', 'Saint-Nazaire', 'FR'), null);
  assert.equal(say('ur', 'سینٹ لوئس', 'Saint-Louis', 'FR'), 'سینٹ لوئس');
  assert.equal(say('ur', 'لا باففی', 'La Baffe', 'FR'), null); // a silent e written as an i
  assert.equal(say('ur', 'لا روشیل', 'La Rochelle', 'FR'), 'لا روشیل');
  assert.equal(say('ur', 'وال-ڈی-ریول', 'Val-de-Reuil', 'FR'), 'وال-ڈی-ریول');
  assert.equal(say('ur', 'مارسیل کاپہلا اراؤنڈڈسمنٹ', 'Marseille 01', 'FR'), 'مارسیل کا پہلا اراؤنڈڈسمنٹ');
});

test('the word for a town that its own name does not have', () => {
  assert.equal(say('hi', 'योकोहामा शहर', 'Yokohama', 'JP'), 'योकोहामा');
  assert.equal(say('pnb', 'کیسری شہر', 'Kayseri', 'TR'), 'کیسری');
  assert.equal(say('pnb', 'اسلام شہر', 'Eslamshahr', 'IR'), 'اسلام شہر'); // part of the name
  assert.equal(say('mr', 'मुकोनो नगर', 'Mukono', 'UG'), 'मुकोनो');
  assert.equal(say('kn', 'ಜಾಮ್ ನಗರ', 'Jamnagar', 'IN'), 'ಜಾಮ್ ನಗರ'); // nagar is half the name
  assert.equal(say('mr', 'नवान शहर', 'Nawanshahr', 'IN'), 'नवान शहर');
  assert.equal(say('hi', 'वैटिकन नगर', 'Vatican City', 'VA'), 'वैटिकन नगर');
  assert.equal(say('ckb', 'پارێزگای ڤێرۆنا', 'Verona', 'IT'), 'ڤێرۆنا'); // "province of"
  assert.equal(say('ja', 'テーサバーンナコーン・チエンマイ', 'Chiang Mai', 'TH'), 'チエンマイ'); // the Thai for "city municipality"
  assert.equal(say('ko', '뢰도우레시', 'Rødovre', 'DK'), '뢰도우레');
});

test('a Japanese town is found by what people type, without the word for city or ward', () => {
  assert.deepEqual(typedJa(['奈良', '奈良市'], ['ならし'], 'Nara-shi').sort(), ['なら', 'ならし', '奈良'].sort());
  assert.deepEqual(typedJa(['港区'], undefined, 'Minato City').sort(), ['みなと', 'みなとく', '港'].sort());
  assert.ok(typedJa(['十日町', '十日町市'], ['とおかまちし'], 'Tōkamachi').includes('とおかまち'));
  assert.ok(typedJa(['大田区'], undefined, 'Ōta', 'Ota').includes('おおた')); assert.ok(typedJa(['東大阪', '東大阪市'], undefined, 'Higashiosaka', 'Higashiōsaka').includes('ひがしおおさか'));
  assert.ok(typedJa(['南陽', '南陽市'], undefined, 'Nan’yō').includes('なんよう'));
  assert.deepEqual(typedJa(['函館'], ['はこだて'], 'Hakodate'), ['はこだて']);
});

test('Arabic as a map prints it', () => {
  assert.equal(printed('قـشتالة وليون', 'ar'), 'قشتالة وليون'); assert.equal(printed('البيّض', 'ar', 'DZ'), 'البيض'); assert.equal(printed('قره\u200c شهر', 'ar'), 'قره شهر');
  assert.equal(printed('(محافظة البحر الأحمر', 'ar'), 'محافظة البحر الأحمر'); assert.equal(printed('ولاية تونس)', 'ar'), 'ولاية تونس'); assert.equal(printed('اقليم مارا', 'ar'), 'إقليم مارا');
  assert.equal(printed('ام الارانب', 'ar', 'LY'), 'أم الارانب'); assert.equal(printed('ابو الخصيب', 'ar', 'IQ'), 'أبو الخصيب'); assert.equal(printed('ام ماين', 'ar', 'DE'), 'ام ماين'); // only where Arabic is spoken
  assert.equal(printed('عمّان', 'ar', 'JO'), 'عمّان'); assert.equal(printed('عُمان', 'ar', 'OM'), 'عُمان'); // told apart by their marks
  assert.equal(printed('تهران\u200cپارس', 'fa'), 'تهران\u200cپارس'); // Persian needs its joiner
});
