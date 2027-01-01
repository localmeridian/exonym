// Choosing one name per language from what the sources offer.
import { Converter } from 'opencc-js';
import { apart } from './families.mjs';
import { byLetter } from './byletter.mjs';
import { fold, scriptOf, scriptsFor } from '../lib/text.js';

const simplify = Converter({ from: 't', to: 'cn' }), traditional = Converter({ from: 'cn', to: 't' });
const HANT = new Set(['zh-hant', 'zh-tw', 'zh-hk', 'zh-mo', 'yue']);
// The converter is made for sentences. In names these letters stand for a sound, and stay as they are: 巴拉瓜里, not 巴拉瓜裏.
// Measured on 53,402 names from Taiwan's own list: made simple and turned back, 93% came out right without this, 99% with it.
const PLAIN = { 裏: '里', 裡: '里', 託: '托', 佈: '布', 誇: '夸', 幹: '干', 佔: '占', 採: '采', 捨: '舍', 剋: '克', 紮: '扎', 鬆: '松', 伕: '夫', 鹹: '咸', 濛: '蒙', 嶽: '岳', 巖: '岩', 鬥: '斗', 衝: '沖', 樸: '朴', 慄: '栗', 澱: '淀' };
const ONE_WAY = { 峯: '峰', 羣: '群', 啓: '啟', 衆: '眾', 査: '查' }; // two ways to write one letter
const plainly = (s, cc) => s.replace(/[裏裡](?!海)|採(?![石礦])|鹹(?![水湖海])|(?<!騰)衝|澱(?!山)|[託佈誇幹佔捨剋紮鬆伕濛嶽巖鬥樸慄]/gu, (c) => (/^K[RP]$/.test(cc) && /[巖嶽]/.test(c) ? c : PLAIN[c]));
// Letters printed in Taiwan and Hong Kong. One from outside them that the converter would change is a simplified one: 弗兰肯塔尔
const BIG5 = new Set(); { const d = new TextDecoder('big5'); for (let a = 0xa1; a < 0xfa; a++) for (let b = 0x40; b < 0xff; b++) if (b < 0x7f || b > 0xa0) for (const c of d.decode(new Uint8Array([a, b]))) BIG5.add(c); }
const simplified = (s) => [...s].some((c) => !BIG5.has(c) && traditional(c) !== c && !ONE_WAY[c]);
// Six letters that Taiwan and Hong Kong print too, so that nothing above takes them for simplified ones, and that the converter leaves standing
// in some names. In a name from abroad or the mainland they are the simplified letter: 圣保 is 聖保, 阿杰羅拉 is 阿傑羅拉, 丰南 is 豐南
const LEFT = { 圣: '聖', 宁: '寧', 丰: '豐', 杰: '傑', 庄: '莊', 云: '雲' };
/** A Chinese name in the mainland's letters. */
export const hans = (s) => simplify(s);
// The Đ of Vietnamese and Serbian is often typed as Iceland's Ð, which looks the same and is another letter: Ðiện Biên Phủ, Ðenovići
// Arabic as a map prints it: without the doubling mark, the line that stretches a word (قـشتالة), marks nobody sees, or half a bracket
// and, where Arabic is spoken, with the hamza of three words that begin many names and are often typed bare: أم, أبو, أولاد
const ARAB = /^(DZ|BH|KM|DJ|EG|IQ|JO|KW|LB|LY|MR|MA|OM|PS|QA|SA|SO|SD|SY|TN|AE|YE|EH|IL|TD)$/;
// (Amman keeps its mark, and Oman its own: without them they are one word, عمان)
export const printed = (s, tag, cc) => (tag === 'ar' && !/^(عمّان|عُمان)$/u.test(s) ? (ARAB.test(cc) ? s.replace(/(?<![^ ])(ام|ابو|ابي|اولاد) (?=\p{L})/gu, (_, w) => ({ ام: 'أم', ابو: 'أبو', ابي: 'أبي', اولاد: 'أولاد' }[w] + ' ')) : s).replace(/[\u0640\u064b-\u0652\u200c-\u200f]/g, '').replace(/^[(（]([^)）]*)$|^([^(（]*)[)）]$/u, '$1$2').replace(/^[اأ]قليم /u, 'إقليم ').replace(/^(ابرشية|أبريشة) /u, 'أبرشية ').replace(/^محافطة /u, 'محافظة ').trim() : s);
const hamzas = (s) => (s.match(/(?<![^ ])[أإآ]|[ؤئء]/gu) ?? []).length;
export const dyet = (s, tag, cc) => (/^(is|fo)$/.test(tag) || /^(IS|FO)$/.test(cc) ? s : s.replace(/Ð/g, 'Đ').replace(/ð/g, 'đ'));
/** A Chinese name in the letters of Taiwan and Hong Kong. */
export function hant(s, code, cc) {
  const theirs = HANT.has(code?.toLowerCase()), turn = theirs ? simplified(s) : simplify(s) === s || simplified(s);
  if (cc === 'JP') return turn && !theirs ? traditional(s) : s; // 峯 and 桜 are how they are written there
  if (turn) s = traditional(s);
  if (turn || !/^(TW|HK|MO)$/.test(cc)) s = plainly(s, cc);
  if (!/^(TW|HK|MO)$/.test(cc)) s = s.replace(/[圣宁丰杰庄云]/gu, (c) => LEFT[c]);
  return s.replace(/[峯羣啓衆査]/gu, (c) => ONE_WAY[c]);
}

// "City of", "Municipality of": words that say what a place is, not what it is called.
// [pattern, replacement]; a name that is nothing but such words in the genitive is dropped instead (null).
const TYPE_WORDS = {
  es: [[/^(Municipio|Ayuntamiento|Localidad|Freguesia|Subdistrito) de /i, ''], [/ (Subdistricto|CDP)$/, '']], ca: [[/^Municipi d(e |')/i, '']], pt: [[/^(Município|Concelho|Freguesia|Comuna|Distrito) (de|do|da) /i, '']], gl: [[/^(Concello|Municipio) (de|do|da) /i, '']],
  fr: [[/^(Commune|Municipalité|Ville|Canton|Sous-district|Xian|District|Bourg|Freguesia|Bannière) (de |d'|d’|du )/i, '']], it: [[/^(Comune|Municipalità|Dipartimento|Distretto|Contea|Contado|Città) (di |d')/i, '']], ro: [[/^(Comuna|Municipiul|Orașul) /i, '']],
  de: [[/^(Gemeinde|Stadt|Stadtgemeinde|Marktgemeinde|Municipio|Freguesia de) /, ''], [/ (AG|AI|AR|BE|BL|BS|FR|GE|GL|GR|JU|LU|NE|NW|OW|SG|SH|SO|SZ|TG|TI|UR|VD|VS|ZG|ZH)$/, '']], nl: [[/^Gemeente /i, '']], en: [[/^(City|Municipality|Town|Commune|Township|District|County|Borough) of /, ''], [/ (Municipality|municipality|District|Township|Subdistrict|County)$/, '']],
  sv: [[/ (kommun|landskommun|stad)$/, null]], nb: [[/ kommune$/, null]], da: [[/ Kommune$/i, null]], fi: [[/ (kunta|kaupunki)$/, null]], et: [[/ (vald|linn|maakond)$/, null], [/ Shi$/, '']],
  lv: [[/ (novads|pagasts|pašvaldība|pilsēta)$/, null]], lt: [[/ (savivaldybė|seniūnija|rajonas|miestas)$/, null]], pl: [[/^(Gmina|Powiat) /i, null]], cs: [[/^(Obec|Okres) /i, null]], sk: [[/^(Obec|Okres) /i, null]],
  hr: [[/^(Općina|Grad) /, null]], bs: [[/^(Općina|Grad) /, null]], sl: [[/^(Občina|Mestna občina) /, null]], sr: [[/^(Општина|Град) /, null]], mk: [[/^(Општина|Град) /, null]], bg: [[/^Община /, null]],
  uk: [[/ (район|міськрада|громада|сільрада)$/, null]], ru: [[/ (район|сельсовет|муниципалитет)$/, null]], be: [[/ (раён|сельсавет)$/, null]],
  vi: [[/^(Thành phố|Thị xã|Thị trấn|Huyện|Xã) /i, '']], id: [[/^(Kota|Kotamadya|Munisipalitas|Distrik) /, ''], [/^Kabupaten /, null]], ms: [[/^Bandar Raya /, ''], [/^(Daerah|Majlis|Kabupaten) /, null]], tl: [[/^(Lungsod|Lalawigan|Distrito) ng /i, '']],
  tr: [[/ (Belediyesi|ilçesi)$/i, null]], th: [[/^ประเทศ/, ''], [/^(เทศมณฑล|เทศบาลนคร|เทศบาลเมือง|เทศบาลตำบล|อำเภอ|ตำบล)/, '']], hi: [[/ (जिला|ज़िला|जिल्हा|नगर निगम|काउंटी|नगरपालिका)$/, ''], [/ गाँव$/, '']],
  he: [[/^עיריית /, '']], fa: [[/^(شهرستان|بخش|دهستان|شهرداری) /, null], [/^(شهر|شهرک) /, '']], ar: [[/^(بلدية|محافظة|قضاء|ناحية|مركز|مقاطعة|ولاية) /, null], [/^(قرية|ريف|بلدة|حي|عزلة|ضاحية|لواء|دائرة|آتول) /, '']], el: [[/^Δήμος /, null]], ka: [[/ს (მუნიციპალიტეტი|რაიონი)$/, null]],
  sw: [[/^(Tarafa|Wilaya|Mkoa|Mji) (ya|wa|la) /i, '']], cy: [[/^(Ardal|Bwrdeistref|Sir|Bwrdeisdref) /, '']], jv: [[/^Kutha /, '']], mg: [[/^Kota /, '']], tg: [[/^(Вилояти|Шаҳри|Ноҳияи) /, '']], sq: [[/^(Komuna|Bashkia) /, '']], ur: [[/ (کاؤنٹی|ضلع|میونسپلٹی|تحصیل)$/, '']],
  ko: [[/ (시|군|구)$/, '']], mn: [[/ (сум|аймаг|дүүрэг)$/, '']], ug: [[/ (يېزىسى|بازىرى|ناھىيىسى|ناھىيەسى)$/, '']], eu: [[/ (barrutia|konderria|udalerria)$/i, '']], hu: [[/ (járás|község|megye)$/, '']], uz: [[/ tumani$/, '']], ba: [[/ ауылы$/, '']], ta: [[/ (நகராட்சி|மாவட்டம்)$/, '']], bn: [[/ (পৌরসভা|জেলা|উপজেলা)$/, '']], ne: [[/ (नगरपालिका|जिल्ला|गाउँपालिका)$/, '']], gu: [[/ (મ્યુનિસિપાલિટી|જિલ્લો)$/, '']], te: [[/ (మున్సిపాలిటీ|మండలం|జిల్లా)$/, '']], mr: [[/ (म्युन्सिपाल्टी|जिल्हा)$/, '']], kn: [[/ (ಪುರಸಭೆ|ಜಿಲ್ಲೆ)$/, '']], hy: [[/ (շրջան|համայնք)$/, null]], kk: [[/ (Тауншип|ауданы)$/, '']], ky: [[/ (Тауншип|району)$/, '']], fo: [[/ kommuna$/, null]], qu: [[/ (kitilli|distritu)$/, '']], ay: [[/ jisk'a t'aqa suyu$/, '']], nn: [[/ kommune$/, null], [/ i \p{Lu}[\p{L} ]+$/u, '']], oc: [[/^Comuna de /, '']], eo: [[/ (AG|AI|AR|BE|BL|BS|FR|GE|GL|GR|JU|LU|NE|NW|OW|SG|SH|SO|SZ|TG|TI|UR|VD|VS|ZG|ZH)$/, '']],
};

// Another language's word for a town, copied along with its name: "Obec Petrovice" is only Czech
const COPIED = /^(Obec|Město|Městys|Občina|Gmina|Município|Freguesia|Kecamatan) ((de|do|da|di|del) )?(?=\p{Lu})|(?<=\p{L}) ((Charter )?Township|Municipality|CDP)$/u; // a charter township is a kind of township: Clinton, not Clinton Charter
// Greek articles tell villages apart by their prefecture: Πάχη Αττικής
const PREFECTURE = / (Αττικής|Θεσσαλονίκης|Μαγνησίας|Πρέβεζας|Κοζάνης|Εύβοιας|Βοιωτίας|Θεσπρωτίας|Κέρκυρας|Χαλκιδικής|Σερρών|Πέλλας|Ημαθίας|Πιερίας|Κιλκίς|Δράμας|Καβάλας|Ξάνθης|Ροδόπης|Έβρου|Φλώρινας|Καστοριάς|Γρεβενών|Ιωαννίνων|Άρτας|Λάρισας|Τρικάλων|Καρδίτσας|Φθιώτιδας|Φωκίδας|Ευρυτανίας|Αιτωλοακαρνανίας|Αχαΐας|Ηλείας|Κορινθίας|Αργολίδας|Αρκαδίας|Λακωνίας|Μεσσηνίας|Ηρακλείου|Χανίων|Ρεθύμνης|Ρεθύμνου|Λασιθίου|Λέσβου|Χίου|Σάμου|Κυκλάδων|Δωδεκανήσου|Ζακύνθου|Κεφαλληνίας|Λευκάδας|Αιτωλίας|Ρόδου|Κρήτης)$/u;

// Eskişehir, Shahrisabz, Sadr City: the word is part of the name
const words = (s) => s.split(/[\s–-]+/).filter(Boolean);
/** Is every word of a name like some word of what the place is called? "Terra Nova Bahia" is not all Terra Nova. */
// does a French word with a silent e at its end have an i there in Urdu? Not -gne and -lle, which may sound so
const spelledOut = (s, name) => { const ur = words(s), fr = words(name); return ur.length === fr.length && fr.some((w, i) => w.length > 2 && /[^aeiouyéèêë]e$/iu.test(w) && !/gne$/i.test(w) && /[^یئےاو]ی$/u.test(ur[i]) || /qu?e?$/i.test(w) && /قوی$/u.test(ur[i])); };
const allItsOwn = (s, tag, place) => words(s).every((w) => (CITY_WORD.test(plainOf(place.name)) && /^شهرک?$/u.test(w)) || words(place.name).some((x) => apart(w, tag, x, 'en') < 0.45));
const plainOf = (s) => s.normalize('NFD').replace(/\p{M}/gu, ''); // Bānsgāon
const CITY_WORD = /sha?k?hr|sahar$|[sş]eh[ie]r|town$|\b(city(?! of)|town|gorodok|madinat)\b/i;
// Languages whose sources write "Lhasa city" for Lhasa
const CITY = { ar: /^مدينة (.+)$/u, ta: /^(.+) நகரம்$/u, gu: /^(.+) શહેર$/u, sd: /^(.+) (?:شهر|شھر)$/u, ne: /^(.+?)(?:को)?(?: (?:पुरानो|प्राचीन))? सहर$/u, ps: /^(?!د )(.+) ښار$/u, si: /^(.+) නගරය$/u, kn: /^(.+) ನಗರ$/u, ur: /^(.+) شہر$/u, mr: /^(.+) शहर$/u, qu: /^(.+) llaqta$/u, nn: /^Byen (.+)$/u, ga: /^Cathair (.+)$/u, cy: /^Dinas (.+)$/u, sw: /^Jiji la (.+)$/u, ha: /^Birnin (?!Kebbi|Kudu|Gwari|Magaji|Konni|Gaour)(.+)$/u, ky: /^(.+) шаары$/u, kk: /^(.+) қаласы$/u, ba: /^(.+) ҡалаһы$/u, tt: /^(.+) шәһәре$/u, uz: /^(.+) (?:shahri|shahar)$/u, az: /^(.+) şəhəri$/u, ug: /^(.+) شەھىرى?$/u, hi: /^(.+) शहर$/u, bn: /^(.+) (?:শহর|সিটি)$/u, te: /^(.+) నగరం$/u, pa: /^(.+) ਸ਼ਹਿਰ$/u, pnb: /^(.+) شہر$/u, ckb: /^(?:شاری|پارێزگای|شارەوانیی) (.{2,})$/u,  mn: /^(.+) хот$/u, tk: /^(.+) şäheri$/u, nan: /^(.+)-(?:chhī|kūn|koān|tìn|khu|hiong)$/iu, hak: /^(.+)-(?:sṳ|yen|khî)$/iu, myv: /^(.+) ош$/u, xal: /^(.+) балһсн$/u, bxr: /^(.+) (?:хото|һуурин)$/u, new: /^(.+) (?:उपमहानगर|नगरपालिका|जिल्ला)$/u, za: /^(.+) (?:Si|Gih|Yen)$/u, tly: /^(.+) rəjon$/u, su: /^Kota (.+)$/u, nds: /^Gemeen (.+)$/u, gsw: /^(.+) [A-Z]{2}$/u, udm: /^(.+) (?:кар|черкогурт)$/u, sat: /^(.+) ᱦᱚᱱᱚᱛ$/u, shn: /^ဝဵင်း(.{3,})$/u, min: /^(?:Koto|Kota) (.+)$/u, bjn: /^(?:Kuta|Kota) (.+)$/u, ace: /^(?:Kuta|Kota) (.+)$/u, ban: /^Kota (.+)$/u, bug: /^(?:Kuta|Kota) (.+)$/u, hil: /^Dakbanwa sang (.+)$/u, ilo: /^Siudad (?:ti|a) (.+)$/u, bcl: /^Syudad (?:nin|kan) (.+)$/u, war: /^Syudad han (.+)$/u, ceb: /^Dakbayan sa (.+)$/u, pam: /^Lakanbalen ning (.+)$/u, lad: /^Sivdad de (.+)$/u, kaa: /^(.+) qalası$/u, zza: /^(.+) \(?bacar\)?$/u }; // not Slovene mesto: Novo mesto is a name

// Wards, counties and towns named by their kind: right for a region's name, not for a town's
const KIND = { fr: /^(?:arrondissement|préfecture|sous-comté|kecamatan|district administratif) (?:de |d'|d’|du )(.+)$/iu, uk: /^Район (.+)$/u, ro: /^(?:Districtul|Sectorul) (\p{Lu}.+)$/u, pt: /^(?:[Cc]ondado|[Cc]idade) de (\p{Lu}.+)$/u, es: /^(?:[Cc]ondado|[Cc]iudad) de (\p{Lu}.+)$/u, ar: /^(?:منطقة|مديرية) (.+)$/u, ko: /^(\S{2,}) 지구$/u, ur: /^ضلع (.+)$/u, tr: /^(.+) (?:şehristanı|ili)$/u };

// The same for the words left out above, dropped only where the place's own name doesn't have them (Cape Town, New District)
const AREA_WORDS = {
  en: /^(.{2,}) (Town|town|Department|Prefecture|Province|district|Governorate|commune|Commune|Raion|Partido)$/u, es: /^(Provincia|Distrito|Raión|Departamento|Municipalidad|Prefectura|Gobernación|Partido) (?:del |de )?(\p{Lu}.+)$/u,
  pt: /^(Província|Departamento|Raion) (?:de|do|da) (\p{Lu}.+)$/u, fr: /^(Département|Province|Gouvernorat|Raïon) (?:de |du |d['’])(\p{Lu}.+)$/u, it: /^(Provincia|Dipartimento) (?:di |del |d['’])(\p{Lu}.+)$/u,
  de: /^(Distrikt|Provinz|Rajon|Landkreis|Gouvernement) (\p{Lu}.+)$/u, nl: /^(.{2,}) (District)$/u, pl: /^(Dystrykt|Prowincja|Rejon|Hrabstwo) (\p{Lu}.+)$/u, ro: /^([dD]istrictul) (\p{Lu}.+)$/u, tr: /^(Partido) de (\p{Lu}.+)$/u,
  uz: /^(.{2,}) (gubernatorligi|viloyati|rayoni)$/u, id: /^(Daerah|Barangay|Pemukiman|Distrik) (\p{Lu}.+)$/u, ms: /^(Bandar|Perbandaran|Munisipaliti|Paroki|Pekan) ?(\p{Lu}.+)$/u, tl: /^(Lungsod) (\p{Lu}.+)$/u,
  // Persian and Urdu have such words before and behind; a Paris arrondissement keeps its number
  ur: /^(?:رورل میونسپلٹی آف|رورل میونسپلیٹی آف|بلدیہ) (?!.*\p{Nd})(.{2,})$|^(.{2,}?)(?: (?:ذیلی|ریجنسی|(?:چارٹر )?ٹاؤن شپ|گاؤں|بلدیہ|میونسپلیٹی|میونسپیلیٹی|تعقلہ|تعلقہ|منڈل|ڈسٹرکٹ|کینٹن|ڈویژن|صوبہ|\S+ (?:اور \S+ )?خود مختار)|ضلع)$/u, pa: /^(ਜ਼ਿਲ੍ਹਾ|ਜਿਲ਼੍ਹਾ|ਗ੍ਰਾਮ ਪੰਚਾਇਤ) (.{2,})$/u, si: /^(.{2,}) (නගර සභාව|මුනිසිපලිටි)$/u, te: /^(.{2,}) (ప్రావిన్స్|నగరం)$/u, ar: /^(ولسوالی|مقاطعة|مجلس|منطقة)[ _]+([^_]+)_*$/u, fa: /^(?:ولسوالی|ناحیهٔ?|ناحیۀ|منطقهٔ?|روستای|تحصیل) (?!.*\p{Nd})(.{2,})$|^(.{2,}?)(?: (?:مونیکیپلیتی|تاونشیپ|کانتی)|[ -]آنهالت)$/u, ps: /^(.{2,}) (ولسوالۍ)$/u, bn: /^(.{2,}) (প্রদেশ|পৌর ইউনিট)$/u,
};
// And words that came along from another language, or that say district and county: "Budaka District" in Dutch, "Subdistrik Yutan"
const LATIN_KIND = /^(?<a>.{2,}) (?:Sub-?[Cc]ounty|Subdistrict|District|County|Department|Governorate|Prefecture|Community|Nahiyesi|Mahallesi|[Kk]ommune?|vald|[Mm]unicipality|[Tt]ownship|Distrikt|Ortschaft|Tehsil|Gramapanchayath|Cumhuriyet|munitsipaliteti|partido|xoy|İlçesi|ilçəsi|körzet|kerület|közösség|Hiria|udal|īpašais rajons)$|^(?:Subdistrik|County(?: Otonom(?: \p{L}+)?)?|Kabupat[eèé]n|Nāḩiyat|Comitatul|Gundumar|Garin|Yanayin|Kijiji cha|City|Town|Shire|Borough|Municipality|[Cc]ommune|Comune|Municipi[oi]?|municipi|Municipalitatea|Municipalità locale|Consiglio|Gemeente|(?:Op|Ob)[šs]tina|Općina|Contea(?: autonoma)?(?: [\p{Ll}\p{Lu}]+(?: e [\p{Ll}]+)?)?|Condado(?: Autónomo)?|Distretto (?:rurale|speciale)|Distriktet|[Dd]istri[ck]t(?:ul)?|Mukim|Comuna|Districte|Comtat|Distrito(?: electoral)?|[Dd]istrikto|[Kk]vartalo|[Dd]istretto|[Tt]zitade|Distrett|Ceantar|[Kk]antono|Okrožje|Distrikt|Poddistrikt|Regenca|Dimos|Občina|OBEC|Nagari|Desa|Bezirk|Contae|dystrykt|Jednostka regionalna) (?:(?:de|di|del|of) |d['’]|ta['’] )?(?<b>\p{Lu}.+)$/u;
const ABROAD = { vi: ['VN', /^(?:Quận|Huyện) (?<b>\p{Lu}.+)$/u], th: ['TH', /^(?:เทศบาล|อำเภอ|เขต)(?<b>.{2,})$/u] }; // there, it is how the place is said
const LATIN_TOWN = /^(?<a>.{2,}) (?:City|Town|town|Village)$/u, PINYIN = /^(?<a>.{2,}?) (?:Chengguanzhen|Zhen|Xiang|zhen|xiang|shi)$/u, ENGLISH = /^(US|CA|GB|IE|AU|NZ|JM|BZ|BS|AG|MU|ZA|GH|NG|PH)$/;
const OTHER_KIND = {
  he: /^(?:מחוז|נפת|מועצת|עיריית|בלדיית) (?<b>.{2,})$/u, hi: /^(?<a>.{2,}?) (?:तहसील|उपज़िला|ज़िला|जिला|प्रान्त|प्रांत|सिटी|टाउन|टाउनशिप|नगर पालिका)$/u, bn: /^(?<a>.{2,}?) (?:কাউন্টি|শহর|টাউন|নগরী)$/u, si: /^(?<a>.{2,}?) (?:දිස්ත්‍?රික්කය|සිටි|ප්‍?රාන්තය|පළාත|ටවුම)$/u,
  gu: /^(?<a>.{2,}?) કાઉન્ટી$/u, kn: /^(?<a>.{2,}?) (?:ಕೌಂಟಿ|ಟೌನ್)$/u, or: /^(?<a>.{2,}?) ଜିଲ୍ଲା$/u, sd: /^(?<a>.{2,}?) تعلقو$/u, mn: /^(?<a>.{2,}?)-гүнь$/u, el: /^(?<a>.{2,}?)-γκουν$|^(?:Επαρχία|Κομητεία|Περιοχή) (?<b>.{2,})$/u, ug: /^(?<a>.{2,}?) شەھىر$/u,
  uk: /^(?<a>.{2,}?) Тауншип$/u, kk: /^(?<a>.{2,}?) Вилладж$/u, ky: /^(?<a>.{2,}?) Вилладж$/u, ar: /^(?:وصاية|مقاطعة) (?<b>.{2,})$/u, en: /^(?<a>.{2,}?)(?: \p{Lu}\p{L}+(?: and \p{Lu}\p{L}+)?)? (?:Ethnic|Nationality|Autonomous)$|^(?<b>.{2,}?) (?:township|Tehsil|Cumhuriyet)$/u,
  mr: /^(?<a>.{2,}?) (?:तहसील|जिल्हा)$/u, ml: /^(?<a>.{2,}?) (?:ജില്ല|ഗ്രാമപഞ്ചായത്ത്|മുനിസിപ്പാലിറ്റി)$/u, te: /^(?<a>.{2,}?) (?:ఉపజిల్లా|జిల్లా)$/u, ta: /^(?<a>.{2,}?) (?:நகரியம்|மண்டலம்|வட்டம்|மாவட்டம்)$/u,
  ur: /^(?<a>.{2,}?) کونسل$/u, pnb: /^ضلع (?<b>.{2,})$/u, ru: /^(?:район|округ) (?<b>\p{Lu}.+)$/u, ja: /^(?<a>.{2,}?[^・])・?(?:カウンシル|コムーネ)$|^(?<b>.+?)・デパルタメント$/u,
  tt: /^(?<a>.{2,}?)(?: борынгы)? (?:Җумһуриет|районы|каласы|авылы|бистәсе|муниципалитеты)$/u, ko: /^(?<a>.{2,}?) (?:타운|디스트릭트?|(?:\S+족 )+자치현)$/u,
};
const COUNTY = /District|County|Distri[ck]t|Comtat|Contae|Okrožje|Subdistrik|Sottodistretto|^(מחוז|נפת)|কাউন্টি|දිස්ත්/u;
// In Chinese and Japanese: 堪萨斯州 (Kansas) for Burlingame, 罗德岛州纳拉甘西特, コシュタ駅 (its station), 泰勒凯比尔之战 (its battle)
const THING = /^(.{2,}?)(?:之战|之戰|の戦い|(?<!大)[车車]站|駅|(?:考古)?[遗遺]址|遺跡|神殿)$/u, KATAKANA_CASTLE = /^([ァ-ヺー・＝]{3,})城$/u;
function notTheTown(s, tag, place) {
  const far = (x) => apart(x, tag, place.name, 'en'), said = place.name.toLowerCase();
  const state = /^(.{2,7}[州県縣])[の・]?(.{2,})$/u.exec(s);
  const itsOwn = state && place.name.split(/[\s-]+/).some((w) => w.length > 3 && apart(state[1].slice(0, -1), tag, w, 'en') < 0.5); // Cajazeiras do Piauí
  if (state && !itsOwn && !/[长長]/u.test(state[2][0]) && far(state[2]) < 0.6 && far(state[2]) < far(s)) return state[2];
  if (/^.{2,}州$/u.test(s) && far(s) > 0.6 && far(s.slice(0, -1)) > 0.6) return null;
  const thing = /station|battle|ruin|temple/.test(said) ? null : THING.exec(s) ?? (/castle|schloss|slot|hrad|zamek/.test(said) ? null : KATAKANA_CASTLE.exec(s));
  return thing ? (far(thing[1]) < 0.6 ? thing[1] : null) : s;
}
// A common noun, and then the name: станиця Казанська, kvartalo Minato. "Имени Оразова" is a name
const COMMON = /^(?!имени |imeni |villa |urbs |δ|ε|î)(?:\p{Ll}{4,}|с\.)(?: (?:\p{Ll}{5,}|de|of|di|ka))? (?<b>\p{Lu}.+)$/u;
// "Lerik's district", "the community of Tervel": the name is in the genitive, and nobody has recorded it by itself. At home it is another matter
const OF_THE = { ka: ['GE', /ს (?:თემი|ნაჰია|რაიონი|ოლქი)$/u], fi: ['FI', /n (?:piiri|piirikunta|kunta|maakunta|lääni)$/u], lv: ['LV', / (?:rajons|apgabals|distrikts)$/u], lt: ['LT', / (?:sritis|apskritis|rajonas)$/u], sv: ['', /^Komuna e /u], se: ['', / gielda$/u], is: ['IS', /sveitarfélag$/u] };
// What stands before a tail that only says where: Warkworth på New Zealand, هيدا غيفو (Hida, Gifu), Gefyroudi Serron
const GREEK_OF = /^(.{2,}) (?:Serron|Ioanninon|Xanthis|Kavalas|Dramas|Pellis|Imathias|Trikalon|Kozanis|Florinas|Evrou|Rodopis|Chalkidikis|Prevezas|Kefalonias|Achaias|Korinthias|Argolidas|Arkadias|Lakonias|Messinias|Attikis|Voiotias|Fthiotidas)$/u;
const NUMBERED = /\p{Nd}|(?<!\p{L})[IVXL]+(?!\p{L})/u; // a Paris arrondissement keeps its number, and the word
function whereTail(s, tag, place) {
  if (tag === 'si' && s.includes('\u200d')) { // compared without the sign that joins letters, which one label has and the next has not
    const apiece = (x) => x?.replace(/\u200d/g, ''), of = (o) => ({ si: apiece(o?.si) }), t = whereTail(apiece(s), tag, { ...place, landLabels: of(place.landLabels), regionLabels: of(place.regionLabels), regionKinds: { si: new Set([...(place.regionKinds?.si ?? [])].map(apiece)) } });
    return t && joined(t);
  }
  if (/^(?:nn|nb|da|sv)$/.test(tag)) { const m = /^(.{2,}) (?:på|i) \p{Lu}.*$/u.exec(s); if (m) return m[1]; }
  // German articles tell Czech villages apart by a neighbour: Petrovice u Chabařovic
  if (place.cc === 'CZ' && !/^(cs|sk)$/.test(tag) && s.startsWith(place.name + ' ') && /^ (?:u|nad|pod|v|ve|na) \p{L}/u.test(s.slice(place.name.length))) return place.name;
  if (place.cc === 'GR' && GREEK_OF.test(s)) return GREEK_OF.exec(s)[1];
  if (place.cc === 'JP' && / -\S{1,4}$/u.test(s)) return s.replace(/ -\S+$/u, ''); // अदाची -कू, Adachi and the word for a ward
  const at = s.lastIndexOf(' '), last = s.slice(at + 1), around = (o) => (o?.[tag] && KEYS[tag] ? typed(o[tag], tag) : o?.[tag]), region = around(place.regionLabels), cut = (n) => s.slice(0, n).replace(/[\s–.-]+$/u, ''); if (at < 2) return null;
  // "El Tarf Province": the last word is one that regions end with in this language. Where the name before it is in the genitive there is none to take
  if (place.regionKinds?.[tag]?.has(last) && (INFLECTS.test(tag) ? !/^\p{Lu}/u.test(last) : UNBENT.test(tag))) return INFLECTS.test(tag) || place.cc === 'LV' ? (fold(cut(at)) === fold(place.name) ? cut(at).replace(/['’]$/u, '') : '') : cut(at);
  if (/^(?:MG|KI)$/.test(place.cc)) return null; // Betioky Atsimo and Tarawa Sud are whole names
  for (const land of [around(place.landLabels), region]) if (land && !land.includes(cut(at)) && last.length > 2) { // but Washington D.C. is in Washington D.C.
    if (s.endsWith(' ' + land)) return cut(-land.length - 1);
    const w = s.split(' '), of = words(land); if (of.includes(last)) { while (w.length > 1 && of.includes(w.at(-1))) w.pop(); return cut(w.join(' ').length); } // Comendador Elías Piña
  }
  return null;
}
// Words that only ever say what a place is, so what is left is its name, whether or not it sounds like the one we know it by: a
// county's seat is told by its county (Түнэл сум, Poskam İlçesi). Not where the place's own name has such a word (Atafu Village)
const SURELY = {
  kk: /^(?<a>.{2,}?) (?:сум|кенті|ауылы|ауданы)$|^Вилладж оф (?<b>.{2,})$/u, ky: /^(?<a>.{2,}?) (?:айылы|району|аймагы)$|^Вилладж оф (?<b>.{2,})$/u, tt: /^(?<a>.{2,}?) (?:муниципалитеты|кенте|авылы|районы)$/u,
  az: /^(?<a>.{2,}?)(?<!sk) (?:rayonu|dehistanı|qəsəbəsi)$/u, tk: /^(?<a>.{2,}?) (?:etraby|welaýaty)$/u, uz: /^(?<a>.{2,}?)(?: qishloq)? (?:okrugi|qishlog['ʻ‘’]i)$/u, mn: /^(?<a>(?!.*гарын).{2,}?) хошуу$/u, zu: /^(?<a>.{2,}?) (?:Constituency|Territory)$/u,
  rw: /^Umurenge wa (?<b>.{2,})$/u, tg: /^(?:Деҳоти|Ҷамоати(?: деҳоти)?) (?<b>.{2,})$/u, sd: /^(?<a>.{2,}?) ضلعو$/u, gu: /^(?<a>.{2,}?) (?:કાઉન્ટી|તહેસીલ)$/u, mr: /^(?<a>(?!.*ऑटोनोमस).{2,}?) काउंटी$/u, ps: /^(?<a>.{2,}?) ولسوالي$/u, myv: /^(?<a>.{2,}?)(?<!нь) веле$/u, mdf: /^(?<a>.{2,}?)(?<!нь) веле$/u, ce: /^(?<a>.{2,}?) ДжумхӀурийет$/u,
  th: /^(?<a>.{2,}?) (?:คันทรี่|ซิตี้|ทาวส์|ทาวน์)$/u, te: /^(?<a>.{2,}?) (?:కంట్రీ|పట్టణం|సిటీ)$/u, ta: /^(?<a>(?!.*ஆடோனோமோஸ்).{2,}?) (?:கவுண்டி|ஊராட்சி|பிரிட்டிஷ் கொலம்பியா)$/u, el: /^(?<a>.{2,}?) Σίτι$/u,
  ko: /^(?<a>.{2,}?)(?:(?: \S+족)+ (?:향|진|자치현)| 테실| 향| 진| 현|(?: \S+)? 자치현)$/u, sv: /^(?:Srŏk|Desa) (?<b>\p{Lu}.+)$|^(?<a>.{2,}?)(?: Stad|[ -]?distriktet)$/u, da: /^(?<a>.{2,}?)[ -]?distriktet$/u, nb: /^(?<a>.{2,}?) (?:By|kibbutz)$/u, nn: /^(?<a>.{2,}?) (?:By|kibbutz)$/u, eu: /^(?<a>.{2,}?) city$/u,
  hu: /^(?<a>.{2,}?) kormányzóság$/u, hr: /^(?<a>.{2,}?) village\. Utah$/u, fr: /^Xian autonome .*?(?:de |d['’])(?<b>\p{Lu}.+)$|^(?:de |d['’])(?<c>\p{Lu}.+)$/u, tr: /^(?<a>.{2,}?)(?: \S+ Özerk)? İlçesi$/u,
  mg: /^Distrikan['’]i (?<b>.{2,})$/u, av: /^(?<a>.{2,}?) шагьар$/u,
  km: /^(?:ភូមិ|ស្រុក|សង្កាត់|ឃុំ|ខណ្ឌ|ខេត្ត)\s*(?<b>.{3,})$/u, lo: /^(?:ແຂວງ|ຈັງຫວັດ)\s*(?<b>.{3,})$/u, ne: /^(?<a>.{2,}?) (?:उप)?महानगरपालिका$/u, dz: /^(?<a>.{3,}?)་?རྫོང་ཁག$/u, ml: /^(?<a>.{2,}?) (?:ഗ്രാമ ?പഞ്ചായത്ത്|പഞ്ചായത്ത്|നഗരസഭ)$/u, bn: /^(?<a>.{2,}?) (?:সমষ্টি উন্নয়ন|সমষ্টি উন্নয়ন) ব্লক$/u,
  hi: /^(?<a>.{2,}?) (?:विधानसभा निर्वाचन क्षेत्र|उर्फ .+)$/u, as: /^(?<a>.{2,}?) (?:মহকুমা|জিলা)$/u, pa: /^(?<a>.{2,}?) (?:ਜ਼ਿਲ੍ਹਾ|ਜ਼ਿਲ੍ਹਾ)$/u, ur: /^تحصیل (?<b>.{2,})$/u, am: /^(?<a>.{2,}?) ዞን$/u,
  uk: /^(?:Повіт|Округ) (?<b>\p{Lu}.+)$|^(?<a>\p{Lu}[^\s-]+)-\S+ський автономний повіт$/u, ru: /^(?<a>\p{Lu}[^\s-]+)-\S+ский автономный уезд$/u,
};
const IN_CHINA = /^(?<a>.{2,}?)(?: \p{Lu}\p{L}+(?: and \p{Lu}\p{L}+)?)?(?: Ethnic| Autonomous) ?(?:Town|Township|County)?$|^(?<b>.{2,}?) (?:City|Town|Township|Village|Şehri)$|^Kota (?<c>\p{Lu}.+)$/u; // Jili Town
// And labels that hold no name: an adjective, a genitive, the battle there, or letters lost on the way ("Bol sie Kajbicy")
const NO_NAME = {
  uz: / viloyati$/u, az: /sk rayonu$/u, ce: / кӀошт$/u, uk: / сільська адміністрація$/u, lv: / komūna$/u, sq: /^E \p{Lu}/u, el: /^Δημοτική [Εε]νότητα /u, he: /^קרב (?<b>.{3,})$/u,
};
const EAST_SLAVIC = /^(?:RU|UA|BY|KZ|KG|MD)$/;
function surely(s, tag, place) {
  if (NUMBERED.test(s) || /\b(?:hamlet|island|okrug)\b|(?:town|city)$/i.test(place.name)) return s;
  const far = (x) => apart(x, tag, place.name, 'en');
  if (tag === 'sq' && EAST_SLAVIC.test(place.cc) && /\s-|\s(?!(?:mbi|në|i|e|të) )\p{Ll}/u.test(s)) return null;
  if (tag === 'ha' && place.cc === 'US') s = s.replace(/ Il$/u, ''); // Gardner, Illinois
  if (tag === 'ms' && place.cc === 'ID' && /^Kota \p{Lu}/u.test(s) && (!/^Kota/i.test(place.name) || /^Kota Kota/.test(s))) return s.slice(5);
  const none = NO_NAME[tag]?.exec(s); if (none && !(tag === 'sq' && /^E /.test(place.name)) && !(tag === 'az' && /s['’]?k$/.test(place.name))) return none.groups?.b && far(none.groups.b) < 0.6 ? none.groups.b : null;
  if (tag === 'el' && place.cc === 'GR') { // Αμπελάκια Σαλαμίνας: the Ampelakia of Salamis. Not where the island is what we know it by (Χώρα Αμοργού)
    const w = s.split(' '), own = words(place.name);
    if (w.length === own.length + 1 && /(?:[αάηήοόυύ]ς|ου|ού|ων|ών|ούς)$/u.test(w.at(-1)) && own.every((x, i) => apart(w[i], 'el', x, 'en') < 0.35)) return w.slice(0, -1).join(' ');
  }
  const m = SURELY[tag]?.exec(s) ?? (place.cc === 'CN' && scriptsFor(tag)[0] === 'Latn' ? IN_CHINA.exec(s) : null), bare = m && (m.groups.a ?? m.groups.b ?? m.groups.c);
  return !bare || (tag === 'uk' && place.cc === 'JP' && far(bare) > 0.6) ? s : bare;
}
const INFLECTS = /^(?:ka|xmf|fi|et|vro|lv|ltg|lt|eu|hy|hyw|os|sr|hr|bs|sh|sl|cs|sk|pl|uk|ru|be|bg|mk|eo)$/, UNBENT = /^(?:ta|te|si|kn|gu|mr|hi|bn|ne|ml|pa|or|ug|uz|az|tr|hu|da|nb|nn|sv|zu)$/; // not where "North" or "land" ends a town's name too
/** A name without a word for what the place is, where the rest sounds nearer to what it is called; null for a county's name on a town. */
function unkind(s, tag, place) {
  const latin = tag !== 'en' && scriptsFor(tag)[0] === 'Latn', en = place.labels?.en ?? '';
  const abroad = ABROAD[tag] && ABROAD[tag][0] !== place.cc ? ABROAD[tag][1].exec(s) : null;
  const m = abroad ?? (latin ? LATIN_KIND.exec(s) ?? (place.cc === 'CN' ? PINYIN.exec(s) : null) ?? (ENGLISH.test(place.cc) || / (City|Town|Village)$/.test(en) && place.cc !== 'CN' ? null : LATIN_TOWN.exec(s)) : OTHER_KIND[tag]?.exec(s));
  if (!m) {
    if (OF_THE[tag] && OF_THE[tag][0] !== place.cc && !NUMBERED.test(s) && OF_THE[tag][1].test(s)) { const b = s.replace(/^Komuna e | \S+$/u, ''); return fold(b) === fold(place.name) ? b : null; }
    const tail = whereTail(s, tag, place);
    if (tail === '' && !NUMBERED.test(s) && !(place.langs ?? []).includes(tag)) return null;
    if (tail && !/\s\S{1,3}$/u.test(tail) && words(place.name).length <= words(tail).length && !(tag === 'ar' && place.cc === 'SA') && apart(tail, tag, place.name, 'en') < 0.35 && apart(tail, tag, place.name, 'en') <= apart(s, tag, place.name, 'en')) return tail;
    const low = tag === 'ku' ? null : COMMON.exec(s), b = low?.groups.b; // Kurdish: parêzgeha Matanzasê, Matanzas with an ending
    if (!b) return tag === 'el' && /^(δήμος|δημοτική ενότητα|κοινότητα|επαρχίας) /u.test(s) ? null : s; // the rest is in the genitive
    return apart(b, tag, place.name, 'en') < 0.35 && apart(b, tag, place.name, 'en') <= apart(s, tag, place.name, 'en') ? b : s;
  }
  if ((!latin && !COUNTY.test(s) && place.cc !== 'CN' && / (City|Town|Village)$/.test(en))) return s;
  let bare = m.groups.a ?? m.groups.b; if (/ [Kk]ommun$/.test(s) && bare === place.name + 's') bare = place.name; // Danderyds kommun
  if (tag === 'uz') bare = bare.replace(/ qishloq$/u, '');
  const far = (x) => apart(x, tag, place.name, 'en');
  if (far(bare) < 0.5 && far(bare) <= far(s)) return bare === bare.toUpperCase() && latin ? place.name : bare;
  return COUNTY.test(s) && far(bare) >= 0.6 && !(en && !COUNTY.test(en) && apart(bare, tag, en, 'en') < 0.5) ? null : s;
}
const OWN_WORD = /\b(city|town|village|district|ward|county|province|department|region|new|bandar|pekan|daerah|distrikt|distrito|provincia|departamento|partido)\b/i;
// 木中县, プラプラデーン郡, 투득군: a town abroad under the name of its district. In China, Japan and Taiwan it is how the name is said
// 地区 goes whole, and so does 特区, unless its 特 is the t of the name (奥孔加特区, Ocongate)
// and after a number the word stays, or the name stops short: 巴黎第十区, 巴黎十二区
const EAST = /^(.{2,}?)(?:地区|地區|(?:经济|經濟)?特[区區]|教区|教區|郡区|镇区|鎮區|行政区|行政區|自治区|自治區|自治市|市鎮|市镇|街道|(?<![新老\d]|第[一二三四五六七八九十百]+|[^一二三四五六七八九十百][一二三四五六七八九十百]{2,3})[县縣区區镇鎮郡県])$/u, KOREAN = /^(.{2,}?)[군현구]$/u;

const SCRIPT = {};
const fits = (name, tag) => {
  const want = (SCRIPT[tag] ??= scriptsFor(tag)[0]), s = scriptOf(name);
  return s === want || (want === 'Jpan' && s === 'Hani');
};

const SYLLABLES = Object.fromEntries('a あ i い u う e え o お ka か ki き ku く ke け ko こ ga が gi ぎ gu ぐ ge げ go ご sa さ shi し su す se せ so そ za ざ ji じ zu ず ze ぜ zo ぞ ta た chi ち tsu つ te て to と da だ de で do ど na な ni に nu ぬ ne ね no の ha は hi ひ fu ふ he へ ho ほ ba ば bi び bu ぶ be べ bo ぼ pa ぱ pi ぴ pu ぷ pe ぺ po ぽ ma ま mi み mu む me め mo も ya や yu ゆ yo よ ra ら ri り ru る re れ ro ろ wa わ n ん m ん kya きゃ kyu きゅ kyo きょ gya ぎゃ gyu ぎゅ gyo ぎょ sha しゃ shu しゅ sho しょ ja じゃ ju じゅ jo じょ cha ちゃ chu ちゅ cho ちょ nya にゃ nyu にゅ nyo にょ hya ひゃ hyu ひゅ hyo ひょ bya びゃ byu びゅ byo びょ pya ぴゃ pyu ぴゅ pyo ぴょ mya みゃ myu みゅ myo みょ rya りゃ ryu りゅ ryo りょ'.split(' ').reduce((a, x, i, all) => (i % 2 ? a : [...a, [x, all[i + 1]]]), []));
/** A Japanese place's reading, from its Hepburn spelling: Karuizawa → かるいざわ. Null if it isn't one. */
export function kanaOf(latin) {
  let s = latin.toLowerCase().normalize('NFC').replace(/ō/g, 'ou').replace(/ū/g, 'uu').replace(/[-’' ]/g, (c, i, all) => (/['’]/.test(c) && all[i - 1] === 'n' ? c : '')).replace(/’/g, "'"), out = '';
  while (s) {
    const d = /^(k|s|t|p|c)(?=\1|tch|ch)/.exec(s);
    if (d && (s[0] === s[1] || s.startsWith('tch'))) { out += 'っ'; s = s.slice(1); continue; }
    if (s.startsWith("n'")) { out += 'ん'; s = s.slice(2); continue; } // Nan'yō
    const n = [3, 2, 1].find((n) => SYLLABLES[s.slice(0, n)]);
    if (!n) return null;
    out += SYLLABLES[s.slice(0, n)]; s = s.slice(n);
  }
  return out;
}

const SAID_KIND = { 市: /し$/, 区: /く$/, 町: /(まち|ちょう)$/, 村: /(むら|そん)$/ };
/**
 * What people type for a Japanese town beside its name: how it is read, and both without the word for city, ward, town or
 * village: 奈良 is recorded as ならし and typed なら, 港区 is みなと. `names` are its Japanese names, `kana` the readings recorded.
 */
export function typedJa(names, kana, ...latin) {
  const kinds = [...new Set(names.map((n) => n.at(-1)).filter((c) => SAID_KIND[c]))], out = new Set();
  for (const n of names) if (SAID_KIND[n.at(-1)] && (n.length > 2 || (n.length > 1 && n.at(-1) === '区'))) out.add(n.slice(0, -1));
  for (const n of kana ?? []) { out.add(n); for (const k of kinds) { const bare = n.replace(SAID_KIND[k], ''); if (bare) out.add(bare); } }
  if (!kana?.length) for (const l of new Set(latin)) { // Kochi, Kōchi: one of them may mark what is long
    let n = l && kanaOf(l.replace(/( City|-(shi|ku|machi|cho|chō|mura|son))$/, '')); if (!n) continue;
    if (names.some((x) => x.includes('大'))) n = n.replace(/おう/g, 'おお'); // Ōta, Higashiōsaka
    out.add(n); if (kinds.includes('市')) out.add(n + 'し'); if (kinds.includes('区')) out.add(n + 'く');
  }
  return [...out];
}

/** "Biel/Bienne" is two names; "Мехико/Тлалпан" is a guidebook's city and suburb. Take the one this place goes by, or none. */
function oneOf(s, tag, place) {
  const called = (place.called ??= new Set([place.name, place.ascii, ...(place.alts ?? []).map((a) => a[1])].filter(Boolean).map(fold)));
  const halves = s.split('/').map((x) => x.trim()).filter(Boolean), far = (x) => apart(x, tag, place.name, 'en');
  const best = halves.find((x) => called.has(fold(x))) ?? halves.sort((a, b) => far(a) - far(b))[0];
  return best && (called.has(fold(best)) || far(best) < 0.5) ? best : '';
}

/** "Bratislava – mestská časť Petržalka" names Petržalka, "Phan Rang – Tháp Chàm" the whole of it, "Alsasua – Altsasu" says it twice. */
function halfOf(s, tag, place) {
  const [a, ...rest] = s.split(/ [–—] /), b = rest.join(' ').replace(/^(?:\p{Ll}+ )+(?=\p{Lu})/u, ''), far = (x, n) => apart(x, tag, n, 'en');
  const own = place.name.split(/\s*[-–]\s*/); if (own.length > 2) own.splice(1, own.length, own.slice(1).join(' ')); // Drobeta-Turnu Severin
  if (own.length === 2 && far(a, own[0]) < 0.5 && far(b, own[1]) < 0.5) return /-/.test(a + b) ? s : a + (/\s[-–]/.test(place.name) ? ' - ' : '-') + b;
  return b && far(b, place.name) < far(a, place.name) - 0.1 ? b : a;
}

/** Sinhala letters, joined as they are written. */
const joined = (s) => s.replace(/(?<=[ක-ඝටඨඩඪඬත-ධඳප-භඹෆවශ]්)(?=ර)|(?<=[ජදධ]්)(?=ය)/gu, '\u200d');
/** Persian and Urdu typed with the Arabic yeh and kaf, which look the same in the middle of a word and are other letters. */
const persian = (s, tag) => (/^(fa|ur)$/.test(tag) ? s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک') : s);
// Typed on a neighbour's keyboard, letter for letter: Persian letters in Arabic, Arabic ones in Kurdish, Uzbek ones in Tajik, a digit
// for the Kannada sign it looks like. What a letter is at the end of an Arabic word depends on the word: Musa, but Ali
const KEYS = {
  fa: [[/ے/g, 'ی'], [/ھ/g, 'ه']], ur: [[/ه/g, 'ہ'], [/ې/g, 'ی'], [/ة/g, 'ۃ']], ckb: [[/[يى]/g, 'ی'], [/ك/g, 'ک']], azb: [[/[يى]/g, 'ی'], [/ك/g, 'ک']], pnb: [[/[يى]/g, 'ی'], [/ك/g, 'ک']], mzn: [[/[يى]/g, 'ی'], [/ك/g, 'ک']],
  ar: [[/(?<=موس|عیس|عيس|مصطف|سفل)ی(?!\p{L})/gu, 'ى'], [/ی/g, 'ي'], [/ک/g, 'ك'], [/[ھہە]/g, 'ه']], ps: [[/ك/g, 'ک'], [/ہ/g, 'ه']], sd: [[/ی/g, 'ي']], ks: [[/ي/g, 'ی']],
  he: [[/[\u0591-\u05bd\u05bf\u05c1-\u05c7]/g, '']], tg: [[/ў/g, 'ӯ'], [/Ў/g, 'Ӯ']], el: [[/ἰ/g, 'ί']],
  kn: [[/(?<=[\u0c80-\u0cbf\u0cc0-\u0ccd])೦(?=[\u0c80-\u0cb9])/gu, 'ಂ']], te: [[/(?<=[\u0c00-\u0c4d])౦(?=[\u0c00-\u0c39])/gu, 'ం']],
};
const STANDIN = /[IІ](?=\p{Script=Cyrillic})|(?<=\p{Script=Cyrillic})[IІ]/gu; // for the Caucasian Ӏ, which no keyboard has
for (const t of ['ce', 'av', 'inh', 'lez', 'kbd', 'ady', 'dar', 'lbe']) KEYS[t] = [[STANDIN, 'Ӏ']];
/** A name in the letters its language is written with. */
export function typed(s, tag) {
  // read in the wrong character set: PeÃ±uelas is Peñuelas; "Br√≥s" is past mending
  if (/Ã[\u0080-\u00bf]/.test(s)) s = s.replace(/[ÃÂ][\u0080-\u00bf]/g, (x) => String.fromCharCode(((x.charCodeAt(0) & 31) << 6) | (x.charCodeAt(1) & 63)));
  s = s.replace(/[\u2010\u2011]|(?<=\p{L})--(?=\p{L})/gu, '-').replace(/ʽ/g, '‘').replace(/^[\s"„“”†]+(?=[^"“”]*$)/u, '').replace(/(?<=\p{L})[¡?$]$/u, '');
  if (scriptsFor(tag)[0] === 'Latn') {
    s = s.replace(/(?<=\p{L})["″](?=\p{L})/gu, "'").replace(/^Sː(?=t )/, 'S:'); // Kam"janka, where the Ukrainian has an apostrophe
    if (tag === 'pl') s = s.replace(/[′ʹ]/g, '´');
    if (tag === 'ak' || tag === 'ee') s = s.replace(/ε/g, 'ɛ');
    if (/\p{Script=Cyrillic}/u.test(s) && /\p{Script=Latin}/u.test(s)) s = s.replace(/(?<=\p{Script=Latin}.*)\s+(?:[-–—/]\s*)?\S*\p{Script=Cyrillic}\S*(?:\s+\S*\p{Script=Cyrillic}\S*)*$/u, '') // "Doboj - Дoбoј"
      .replace(/ӯ/g, 'ū').normalize('NFD').replace(/\p{Script=Cyrillic}/gu, (c) => ALIKE[c] ?? c).normalize('NFC');
  }
  if (/[\ufb50-\ufdff\ufe70-\ufefe]/.test(s)) s = s.replace(/[\ufb50-\ufdff\ufe70-\ufefe]+/g, (x) => x.normalize('NFKC'));
  if (!/^(km|lo|my|th|shn|bo|dz)$/.test(tag)) s = s.replace(/(?<=[\u0c4d\u0ccd])\u200b/g, '\u200c').replace(/[\u200b\u2060\ufeff\u00ad]/g, ''); // Telugu letters kept apart, with the sign for it
  if (/\p{Script=Cyrillic}/u.test(s)) s = s.replace(/(?<=\p{Script=Cyrillic})\u0301/gu, ''); // where the stress falls, as an encyclopedia's first line has it
  for (const [re, to] of KEYS[tag] ?? []) s = s.replace(re, to);
  return s;
}
// Letters that a language never uses: the name is another one's, Ukrainian Сен-Жан-ла-Потрі among the Russian ones
const NEVER = {
  ru: /[іїєґўњљћђџјѕѳәөүұқғңһ]/i, uk: /[ыэъёўњљћђџјһ]/i, be: /[ищъїєњљј]/i, bg: /[ыэёіїєґўјњљћђџ]/i, sr: /[ьъыэёщіїєґўйюя]/i, mk: /[ьъыэёщіїєґўйюяћђ]/i, ug: /[یہک]/,
  hi: /\p{Script=Cyrillic}/u, mr: /\p{Script=Cyrillic}/u, ne: /\p{Script=Cyrillic}/u, ur: /[ێۆڕە]/,
};
for (const t of ['kk', 'ky', 'tt', 'ba', 'ce', 'cv', 'os', 'sah', 'mn', 'udm', 'mhr']) NEVER[t] = /[їєґњљћђџ]/i;
NEVER.ce = /[іїєґњљћђџқ]/i;
/** A name as GeoNames has it in a language of the place, which no label or title goes with. */
export const asSaid = (name, tag, place) => surely(typed(persian(name.replace(/\s*\(.*\)$/, ''), tag), tag), tag, place) ?? name;

/** A label as a name: without "(Spain)" or ", Illinois", in the right script and Chinese in the right characters; or null. */
// Danish "Kémo Prefecture" and Malay "Eastern Province": the English label of a region, copied. Without the English word it is a
// name; where a word of English is left, it is not, unless they speak English there. An article's title is what people do write
const ENGLISH_KIND = /^(?:(?<a>.+?) (?:Province|Governorate|Prefecture|Department|Municipality|County|Parish|District|Region|State|Division|Voivodeship|Territory)|(?:Province|Governorate|Emirate|Parish|State|Municipality|Canton|County|District|Region|Republic|Department) of (?:the )?(?<b>.+))$/;
const ENGLISH_WORD = /(^|[\s-])(North|South|East|West|Northern|Southern|Eastern|Western|(?:North|South)(?:east|west)(?:ern)?|High|Upper|Lower|Middle|Central|Inner|Outer|of|and|the|in|Autonomous|Republic|Federal|Capital|Metropolitan|Special|Islands?|Coast|Highlands|Valley|Red|White|Blue|River|Sea|Lakes?|Mountains?|Economic|Administrative|Union)(?=$|[\s-])/;
const SPEAK_ENGLISH = /^(A[GISU]|B[BMSWZ]|C[AK]|DM|F[JK]|G[BDGHIMUY]|HK|I[EMN]|J[EM]|K[EINY]|L[CRS]|M[HPSTUW]|N[AFGRUZ]|P[GHNRW]|RW|S[BCGHLSXZ]|T[COTVZ]|U[GMS]|V[CGIU]|WS|Z[AMW])$/;
const SAME_WORD = { nl: 'West', de: 'West', af: 'West', fy: 'West', nds: 'West' }, NEEDS_KIND = /(^|[\s-])(Central|Capital|Federal|Special|the|in|Red)(?=$|[\s-])/;
// Cebuano "Muḩāfaz̧at Dumyāţ" and "Tul'skaya Oblast'" are Arabic and Russian, letter by letter, and no Cebuano says them; Dutch
// "Changwat Trat" and Swedish "Qusar Rayonu" are the name with the Thai or Azerbaijani word for its kind, which Dutch and Swedish lack
const UNTRANSLATED = /^Muhafazat |^Eparchia | Oblast['’]$/;
function regionally(s, tag, code, place) {
  if (!place.code || /^(en|sco|jam)/.test(tag) || scriptsFor(tag)[0] !== 'Latn') return s;
  if (tag !== 'pl' && UNTRANSLATED.test(s.normalize('NFD').replace(/\p{M}/gu, ''))) return null; // the titles of Cebuano's articles were made by the same program
  if (place.titles?.[code] === s) return s;
  s = s.replace(/^Changwat (?=\p{Lu})/u, ''); if (!/^(az|tr|crh|gag)$/.test(tag)) s = s.replace(/(?<=\p{L}) Rayonu$/u, '');
  const m = ENGLISH_KIND.exec(s), bare = m ? m.groups.a ?? m.groups.b : s, word = ENGLISH_WORD.exec(bare)?.[2];
  if (/Free State$|'s \S+$|ische Region$/.test(s)) return s;
  if (!word) return /ian\S* Voivodeship$/.test(s) ? null : bare; // Silesian is no name
  if (SPEAK_ENGLISH.test(place.cc)) return s;
  return m || (s === place.labels?.en && !NEEDS_KIND.test(s) && word !== SAME_WORD[tag]) ? null : s;
}

// Halle (Saale), Lahr/Schwarzwald, Biel/Bienne: in Germany, Austria and Switzerland an addition in brackets or after a stroke is often part of
// the official name, and tells Halle from Halle and Frankfurt from Frankfurt. It is taken for that where the German label and the title of
// the German article both have it, letter for letter. An article alone may add it only to tell its pages apart: Baden (Niederösterreich)
export function wholeOf(place) {
  if (place.whole !== undefined) return place.whole;
  const l = place.labels?.de?.normalize('NFC');
  return (place.whole = !place.code && !place.area && /^(DE|AT|CH)$/.test(place.cc) && l && l === place.titles?.de?.normalize('NFC') && /\S \(\p{L}[^()]*\)$|\S\/\p{L}[^/]*$/u.test(l) ? l : null);
}
let inWhole = false;
export function clean(raw, tag, code, place, loose = false) {
  if (NOT_A_NAME.test(raw)) return null;
  // kept whole in any language that writes it as German does, if the name without the addition would have stood as it is
  if (!inWhole && wholeOf(place) && raw.normalize('NFC') === place.whole) {
    const bare = place.whole.replace(/ \([^()]*\)$|\/[^/]*$/u, ''); inWhole = true;
    try { if (clean(bare, tag, code, place, loose) === bare) return place.whole; } finally { inWhole = false; }
  }
  if (place.code && (raw = regionally(raw, tag, code, place)) === null) return null;
  if (scriptsFor(tag)[0] === 'Latn' && fold(raw) === fold(place.name) && /^\p{Ll}{4,} /u.test(raw)) return place.name; // "villa di Serio" is not a villa
  raw = raw.replace(/_/g, ' ').replace(/\s*(?:\||:(?!\p{L}{1,2} )).*$/u, ''); // but S:t Michel, Paris 10:e
  if (/ [–—] /.test(raw)) raw = halfOf(raw.replace(/\s*[(（].*$/u, ''), tag, place);
  if (scriptsFor(tag)[0] === 'Latn' && /[a-z]/i.test(raw) && /[а-яіїА-ЯІ]/.test(raw)) raw = raw.replace(/[а-яіїА-ЯІ]/g, (c) => ALIKE[c] ?? c);
  if (place.cc === 'AZ') raw = raw.replace(/ǝ/g, 'ə').replace(/Ǝ/g, 'Ə');
  if (tag === 'os') raw = raw.replace(/æ/g, 'ӕ').replace(/Æ/g, 'Ӕ'); // the same letter, typed on a Latin keyboard
  if (scriptsFor(tag)[0] === 'Cyrl' && /\p{Script=Cyrillic}/u.test(raw) && /\p{Script=Latin}/u.test(raw)) raw = raw.normalize('NFC').replace(/(?<![\p{L}\p{M}])[IVX]+(?![\p{L}\p{M}])|\p{Script=Latin}/gu, (c) => (tag === 'cv' && CHUVASH[c]) || (ALIKE_CYRL[c] ?? c));
  if (tag === 'ja') raw = raw.replace(/(?<=[\u30a1-\u30fa])[―—]/gu, 'ー');
  if (INDIC.test(tag)) { raw = raw.normalize('NFC').replace(/(\p{Mc}|\p{Mn})\1+/gu, '$1').replace(/\u093e([\u0945\u0947\u0948])/gu, (_, c) => ({ '\u0945': '\u0949', '\u0947': '\u094b', '\u0948': '\u094c' })[c]) /* नेपीडाॅ: two signs that look like the one meant */; if (UNSAYABLE.test(raw)) return null; }
  // Sinhala joins an r, and in its own words a y, to the letter before with an invisible sign, which most labels have lost:
  // without it the province comes out in pieces. Not after s, h, l, m or n: Israel and Bahrain are written apart
  if (tag === 'si') raw = joined(raw);
  if (tag === 'ja' && place.cc === 'CN') raw = raw.replace(/[鄉乡]/gu, '郷').replace(/镇/gu, '鎮'); // the Japanese characters, not the Chinese
  if (place.cc === 'JP' && !/[ -]ku$/i.test(place.name)) raw = raw.replace(WARD, '$1');
  if (place.cc === 'IN' && !/ alias /i.test(place.name)) raw = raw.replace(/^(.{2,}?) alias .+$/iu, '$1');
  raw = raw.replace(/#.*$/u, '').replace(/[*+\\…`]+$/u, '').replace(/^["“«](.*)["”»]$/u, '$1');
  if (/^(ar|fa|ur)$/.test(tag)) raw = raw.replace(/[\u064b-\u0650\u0652]/g, ''); // vowel marks, which other names go without
  raw = printed(raw, tag, place.cc);
  raw = typed(persian(raw, tag), tag);
  if (raw.includes('√') || (scriptsFor(tag)[0] === 'Latn' && /\p{Script=Latin}/u.test(raw) && /\p{Script=Cyrillic}/u.test(raw.replace(/\s*[(（].*$/u, '')))) return null;
  if (NEVER[tag]?.test(raw.replace(/\s*[(（].*$/u, ''))) return null;
  // "Fort, Wright", as a program wrote it: one name, where the two together are what the place is called
  const halves = /^(fa|ur)$/.test(tag) && /[\s–-]/.test(place.name) && /^([^,،]+?)\s*[,،]\s*([^,،(]+?)\s*$/u.exec(raw), whole = halves && `${halves[1]} ${halves[2]}`;
  if (whole && allItsOwn(halves[2], tag, place) && words(whole).length <= words(place.name).length && apart(whole, tag, place.name, 'en') < Math.min(0.4, apart(halves[1], tag, place.name, 'en') - 0.1)) raw = whole;
  let s = raw.normalize('NFC').replace(/([\u200c\u200d])+/gu, '$1').replace(/^[\u200b-\u200f]+|[\u200b\u200c\u200e\u200f]+$/gu, '').replace(/\s*[(（[].*?[)）\]]/gu, '').replace(/\s*[(（[].*$/u, '').replace(/^([^(（[]*?)[)）\]]+$/u, '$1').replace(/([\p{L}\p{N}]\p{M}*['’׳.\u200e\u200f]*)\s*[,،٬、，;፥፣၊].*$/u, '$1').replace(/^[\s,،]+/u, '').replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim().replace(/(?<=\p{Script=Latin})`|`(?=\p{Script=Latin})/gu, "'").replace(/(?<=.{2}\p{L}\p{M}*)-$/u, '');
  if (/&$/.test(s)) return null; // cut short
  if (/\p{Script=Cyrillic}/u.test(s) && /\p{Script=Greek}/u.test(s)) { // Карοти, typed with a Greek o; Нэοс Скοпοс is spelled as nobody spells it
    s = s.replace(/ο/g, 'о').replace(/Ο/g, 'О'); if (/\p{Script=Greek}|[эЭѳѲ]|^КС/u.test(s)) return null;
  }
  if (tag !== 'ak' && /\p{Script=Latin}[οιν]|[οιν]\p{Script=Latin}/u.test(s)) s = s.replace(/ο/g, 'o').replace(/ι/g, 'i').replace(/ν/g, 'v');
  if (s.includes('/')) s = oneOf(s, tag, place) || (place.name.includes('/') ? s : '');
  if (!s || s.length > 70 || /^Q\d+$/.test(s)) return null;
  if (!place.titles?.[code] && byLetter(s, tag, place)) return null; // Daqing as "daking"
  if (tag === 'zh-Hans') s = simplify(s);
  // "zh" may hold either kind of characters: if simplifying changes it, it was already traditional
  else if (tag === 'zh-Hant' || tag === 'yue') s = hant(s, code, place.cc);
  // Kansas City is not "Kansas": there "Kota Kansas" and Tagalog's "Lungsod ng Kansas" are the whole name
  const cityToo = / City$/.test(place.name) && place.cc !== 'PH' && ENGLISH.test(place.cc);
  if (cityToo && (/^(id|jv)$/.test(tag) ? /^(Kota|Kutha) / : tag === 'vi' ? /^Thành phố /i : tag === 'ms' ? /^Bandar(aya| Raya) / : /^$/).test(s)) return s;
  for (const [re, to] of TYPE_WORDS[tag] ?? []) if (re.test(s) && !(tag === 'ar' && to === '' && (place.area ? /^ريف /u.test(s) : /^(Karia|Kariat|Qaryat|Rif|Reef|Hay|Hayy) /.test(place.labels?.en ?? ''))) && !(cityToo && tag === 'tl') && !(tag === 'id' && /^Kota/.test(place.name)) && !(tag === 'fa' && to === '' && CITY_WORD.test(plainOf(place.name)))) { if (to === null && !(loose && re.source[0] === '^')) return null; if (s.replace(re, to) === place.landLabels?.[tag]) break; s = s.replace(re, to ?? ''); if (to === null && /^\p{Ll}/u.test(s)) return null; s = s[0].toUpperCase() + s.slice(1); break; }
  if (!place.area) {
    if (tag === 'km') s = s.replace(/^(ទី)?ក្រុង(?!ទេព)\s*(?=.{3})/u, '').replace(/\s+រដ្ឋ.*$/u, ''); // Krung Thep is a name
    if (tag === 'my') s = s.replace(/(?<=.{3})\s*မြို့(နယ်)?$/u, '');
    if (tag === 'lo' && place.cc !== 'LA') s = s.replace(/^ເມືອງ(?=.{3})/u, ''); // in Laos, muang begins many names
    if (tag === 'bo' || tag === 'dz') s = s.replace(/(?<=.{2})།\s.+$/u, '').replace(/^གྲོང་ཁྱེར[་།]?\s*(?=.{3})/u, '').replace(/(?<=.{2})(?<!འི་)(?<!འི)[་།]*\s*གྲོང་(ཁྱེར|རྡལ)[་།]*$/u, '').replace(/[་།\s]+$/u, '');
    if (/^(zh|yue|ja)/.test(tag) && place.cc === 'CN') s = s.replace(tag === 'ja' ? /^(.{2,})(?:街道|(?<!民族)地区)$/u : /^(.{2,})街道$/u, '$1');
    if (tag !== 'cs' && COPIED.test(s)) s = s.replace(COPIED, '');
    if (tag === 'el' && place.cc === 'GR' && PREFECTURE.test(s) && s.split(' ').length > place.name.split(/[ -]/).length) s = s.replace(PREFECTURE, '');
    if (/prefe[ck]t|префект|(^|\s)(توابع|استان)(?=\s|$)/iu.test(s)) return null; // a label for the region around it
    // 札幌市 → 札幌 and 上海市 → 上海, but 四日市 and 余市 are whole names
    if (/^(ja|zh|yue)/.test(tag)) s = s.replace(/^(.{2,}?)(特別|特别|特別自治|特别自治|广域|廣域|広域)市$/u, '$1');
    // nor abroad where the place is called "… City" or "… Town": 胡志明 is the man, 乔治 is George, 魁北克 the province
    const city = /^(zh|yue)/.test(tag) && !/^(CN|TW|HK|MO|JP|KR|KP)$/.test(place.cc) && [place.name, place.labels?.en].some((n) => n && / (City|Town)$/.test(n));
    if (/^(ja|zh|yue)/.test(tag) && !city && /^.{2,}市$/u.test(s) && !/[一二三四五六七八九十廿]日市$/u.test(s)) s = s.slice(0, -1);
    if (tag === 'ja') s = s.replace(/^テーサバーン(?:ナコーン|ムアン)[・ ]?(?=.{2})/u, ''); // the Thai for "municipality of the city", spelled out
    if (tag === 'ko' && /^(?:SE|DK|NO|MK|LV)$/.test(place.cc) && !/(?:s|sh|c|z|x)[iye]?$/i.test(place.name)) s = s.replace(/^(.{2,}?) ?시$/u, '$1');
    // Mukono Nagar: "town", where no town is called so
    if (/^(?:hi|mr|gu|ne|te|kn|bn|ur)$/.test(tag) && !/^(?:IN|PK|BD|NP|LK|BT)$/.test(place.cc) && !/nag[ao]r|negara|\b(?:City|Town)\b|^Mad[iī]nat/i.test(place.name) && !(place.cc !== 'CN' && /\bCity\b/.test(place.labels?.en ?? ''))) s = s.replace(/^(.{2,}) (?:नगर|નગર|নগর|నగర్|ನಗರ|نگر)$/u, '$1');
    if (tag === 'ko' && place.cityWord) s = s.replace(/^(.{2,}?)(특별자치시|특별시|광역시|시)$/u, '$1');
    // a program spelled 1,600 French towns letter by letter: سینٹ-نظارے for Saint-Nazaire
    if (tag === 'ur' && place.cc === 'FR' && /^سینٹ?-/u.test(s)) return null;
    // another wrote every silent e as an i: لا باففی, "la baffi", for La Baffe
    if (tag === 'ur' && place.cc === 'FR' && spelledOut(s, place.name)) return null;
    if (tag === 'ur' && place.cc === 'FR') s = s.replace(/^(پیرس|مارسیل) کا(?=\S)/u, '$1 کا ');
    // "city" is kept where it tells a city from its country (Kuwait City, Mexico City), or is part of the name (Carson City)
    if (tag === 'th' && place.cc !== 'TH') s = s.replace(/^เขต(?=.{2})/u, '');
    const m = CITY[tag]?.exec(s) ?? (/^(ciudad|cidade|condado)| town$/i.test(place.name) ? null : KIND[tag]?.exec(s)), own = m && place.landLabels?.[code ?? tag];
    if (m && place.name !== 'City of London' && !(/^(ur|pnb|sd|ps|gu|ne|hi|bn|te|pa|mr|kn|si|ta)$/.test(tag) && CITY_WORD.test(plainOf(place.name))) && !(tag === 'kn' && /nag[ao]r/i.test(plainOf(place.name))) && !/ City$/.test((place.cc === 'CN' ? null : place.labels?.en) ?? place.name) && !(tag === 'ar' && ARAB.test(place.cc) && [place.name, place.labels?.en].every((n) => n && /^Mad[iī]nat? | (Town|City)$/.test(n)) /* مدينة حمد, Hamad Town: حمد is a man */) && !(own && own.includes(m[1].replace(/و$/, '')))) s = m[1];
  }
  if (!place.area && /^(zh|yue|ja)/.test(tag) && !/^(CN|TW|HK|MO|JP|KR|KP)$/.test(place.cc) && !(s = notTheTown(s, tag, place))) return null;
  if (!place.area && !OWN_WORD.test(place.name)) {
    const office = OFFICE.exec(s); // Amphoe Ko Pha-ngan: the office there, not the town
    if (office && !OFFICE.test(place.name) && apart(office[1] ?? office[2], tag, place.name, 'en') < 0.6) s = office[1] ?? office[2];
    const w = AREA_WORDS[tag]?.exec(s);
    const bare = w && (/^(en|nl|uz|si|te|ps|bn)$/.test(tag) ? w[1] : /^(fa|ur)$/.test(tag) ? w[1] ?? w[2] : w[2]);
    if (bare && !(tag === 'ur' && / گاؤں$/u.test(s) && /ga+(on|m|w)|gao$/i.test(plainOf(place.name))) && apart(bare, tag, place.name, 'en') < 0.6) s = bare; // but Muar is Bandar Maharani, and Chalisgaon ends in the word for a village
    s = surely(s, tag, place);
    if (!s) return null;
    s = unkind(s, tag, place);
    if (!s) return null;
    if (tag === 'th') s = s.replace(/^(?:แขวง|จังหวัด)(?=.{3})/u, '');
    if (tag === 'bo') s = s.replace(/(?<=.{3})་ས་ཁུལ$/u, '');
    // "Sumner, State of Washington", the Japanese way round
    if (tag === 'ja' && place.cc !== 'JP') { const t = /^.{2,}(?:州|県)[・ ]?の?([ァ-ヺー・]{2,})$/u.exec(s); if (t && apart(t[1], tag, place.name, 'en') < 0.6) s = t[1]; }
    if (/^K[RP]$/.test(place.cc)) s = s.replace(/^(\p{Lu}[\p{Script=Latin}'’]+)-(eup|ŭp|myeon|si|gun)$/u, '$1');
    if (place.cc === 'CN' && tag === 'en') s = s.replace(/^(.{2,}) City$/u, '$1');
    const e = !/^(CN|TW|HK|MO|JP)$/.test(place.cc) && (/^(ja|zh|yue)/.test(tag) ? EAST : tag === 'ko' && !/^K[RP]$/.test(place.cc) ? KOREAN : null)?.exec(/特[区區]$/.test(s) && /t\w{0,2}$/i.test(plainOf(place.name)) ? s.slice(0, -1) + '縣' : s);
    if (e && apart(e[1], tag, place.name, 'en') < apart(s, tag, place.name, 'en')) s = e[1];
  }
  if (tag === 'ro' || tag === 'mo') s = s.replace(/ş/g, 'ș').replace(/ţ/g, 'ț').replace(/Ş/g, 'Ș').replace(/Ţ/g, 'Ț');
  s = s.replace(/\s+[.,;:]+$/u, '');
  if (s === 'Krajan' && place.name.endsWith(' Krajan')) s = place.name; // Javanese for the middle of a village: many a "X Krajan" is filed as that alone
  if (/\d/.test(s) && !/\d/.test(place.name)) return null;
  // A language with letters of its own is written in them: nothing half in each, but for numerals and initials (워싱턴 D.C.)
  if (scriptsFor(tag)[0] !== 'Latn' && /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(s)) {
    s = s.replace(/[\s・]+(?![IVX]+$)[A-Z]{2,4}$/u, ''); // "Vapi INA", from a census
    if (/\p{Script=Latin}/u.test(s.replace(/(?<![\p{L}\p{M}])[IVX]+(?![\p{L}\p{M}])|(?<!\p{Script=Latin})\p{Lu}\.(?=\P{L}|\p{Lu}|$)/gu, ''))) return null;
  }
  return fits(s, tag) ? s : null;
}

const OFFICE = /^(?:amphoe|king amphoe|tambon|thesaban(?: (?:tambon|mueang|nakhon))?|desa|kelurahan|kecamatan|kabupaten|reggenza di|prefettura di|nj[eë]sia administrative|municipio de|agb[eè]gb[eè] [iì]j[oọ]ba [iì]b[iíì]l[eẹ]̀?) (\p{Lu}.+)$|^(\p{Lu}.+)-distriktet$/iu;
// What is not a name at all: a page of another kind ("Andoza:", "Category:"), a description, a province "en Indonesia"
// Signs that cannot follow each other, by a slip of the hand: two vowels on one letter, a vowel on none (বাোডিং). Malayalam does write ു്
const INDIC = /^(?:hi|mr|ne|bn|as|pa|gu|or|ta|te|kn|ml|si)$/, VOWEL = '\\u093e-\\u094c\\u09be-\\u09cc\\u0a3e-\\u0a4c\\u0abe-\\u0acc\\u0b3e-\\u0b4c\\u0bbe-\\u0bcc\\u0c3e-\\u0c4c\\u0cbe-\\u0ccc\\u0d3e-\\u0d4c\\u0dcf-\\u0ddf', MUTED = '\\u094d\\u09cd\\u0a4d\\u0acd\\u0b4d\\u0bcd\\u0c4d\\u0ccd\\u0dca';
const UNSAYABLE = new RegExp(`[${VOWEL}][${VOWEL}${MUTED}]|(?:^|[\\s-])[${VOWEL}${MUTED}]`, 'u');
// अदाची-कू, Adachi and the Japanese word for a ward
const WARD = /^(.{2,}?)\s*-\s*(?:కు|கு|ಕು|कु|कू|কু|කු|ку|კუ|կու|קו|κου|كو)$/u;
const NOT_A_NAME = /^[\p{L}\p{M} ]{2,}\d*(:|\.\.)|^zz|^[A-Z]{2}-[A-Z0-9]{1,3}$|^(village|town|city|commune|municipality|settlement) (in|of) |^(provincia|província|province|provinz|provincie) (en|in) \p{Lu}\p{L}+$|^இந்தோனேசியாவில் /u;
// Cyrillic letters that look like Latin ones, typed into a Latin name (Tоshkеnt)
const ALIKE = { а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', І: 'I', ї: 'i', ј: 'j', ѕ: 's' };
// and Latin ones in a Cyrillic name (Кepeтapo, Медельín); Chuvash has letters of its own that are often typed so
const ALIKE_CYRL = { a: 'а', á: 'а', e: 'е', é: 'е', o: 'о', ó: 'о', p: 'р', c: 'с', x: 'х', y: 'у', i: 'і', í: 'и', k: 'к', m: 'м', h: 'һ', A: 'А', B: 'В', E: 'Е', K: 'К', M: 'М', H: 'Н', O: 'О', P: 'Р', C: 'С', T: 'Т', X: 'Х' }, CHUVASH = { ă: 'ӑ', ĕ: 'ӗ', ç: 'ҫ', Ă: 'Ӑ', Ĕ: 'Ӗ', Ç: 'Ҫ' };

// A name from the entry for the commune or province of the same name: only if it is no longer than the place's own ("Lalawigan ng Bursa")
const LENT_EAST = /^(.{2,}?)[乡鄉镇鎮村]$/u;
function lent(name, tag, place, code) {
  if (!name || !place.lent?.has(code)) return name;
  if (/^(zh|yue|ja)/.test(tag)) { if (/[省州縣县郡區区]$/u.test(name)) return null; name = LENT_EAST.exec(name)?.[1] ?? name; }
  const words = (s) => s.split(/[\s-]+/).length;
  return words(name) > words(place.name) ? null : name;
}

const ABBREVIATION = /^[\p{Lu}. ]{1,5}$/u, KANA = /^[\p{Script=Hiragana}\p{Script=Katakana}ー・ ]+$/u;

/**
 * The name of a place in one language, with where it came from: { name, src, others, rival, sure } or null.
 * Order: our corrections; the Wikidata label, when the place is well known or GeoNames agrees; GeoNames'
 * preferred name; the Wikidata label anyway; GeoNames' other names. Historic and colloquial names never.
 */
/** Whether this is what the place was called before it was renamed (`renamed` in data/corrections.json), however the language spells it. */
export const formerly = (name, tag, place) => {
  if (!name || !place.was) return false;
  const near = (a, t) => Math.min(...place.was.map((old) => apart(a, t, old, scriptOf(old) === 'Cyrl' ? 'uk' : 'en'))), nearest = near(name, tag);
  // Xiangyang was Xiangfan, and the two are nearly alike; but GeoNames may have only the old name itself
  return nearest < 0.3 && !(place.name && near(place.name, 'en') > 0.1 && apart(name, tag, place.name, 'en') < nearest);
};

// Names of one place that were given to every other of the same name, or to the municipality it is in. A Turkish name belongs to one
// village in Dobruja, and fourteen called Fântânele all over Romania had it; "Satu Nou" is Ново село only where Serbs live
const NOT_THERE = {
  tr: ['RO', /^(14|37)$/, ['hu', 'de', 'sr']], sr: ['RO', /^(02|05|12|36)$/, ['hu', 'de', 'bg']], kk: ['AT', /^$/, []],
};
export function another(name, tag, place) {
  const [cc, home, others] = NOT_THERE[tag] ?? []; if (!name || !cc || cc !== place.cc || place.area || home.test(place.a1) || apart(name, tag, place.name, 'ro') < 0.9) return false;
  return !others.some((l) => place.labels?.[l] && apart(name, tag, place.labels[l], l) < 0.6); // Vilagoş, as the Hungarians have it
}

/** GeoNames writes some places' names in both their languages at once: of "Urduña / Orduña", the half that is not the other language's, or is known to be this one's. */
export function half(name, own, others) {
  const parts = name.split(/ [-–/] /); if (parts.length !== 2) return name;
  const same = (a) => (b) => !!b && fold(a) === fold(b), i = parts.findIndex((x) => others.some(same(x)));
  return i >= 0 && !others.some(same(parts[1 - i])) ? parts[1 - i] : parts.find(same(own ?? '')) ?? name;
}

export function choose(place, lang) {
  const { tag, from, gn } = lang;
  const fixed = place.fix?.[tag];
  const labels = lang.regional ? place.regionalLabels : place.labels, names = lang.regional ? place.regionalAlts : place.alts;
  let wd = null, wdRaw = null;
  // someone put 125 Russian towns into Hawaiian on Wikidata, Tutayev as Kukaleʻmō; no one writes them. Away from Hawaii it takes an article
  const coined = (n) => tag === 'haw' && !!n && place.cc !== 'US' && !place.area && !place.titles?.haw && fold(n) !== fold(place.name);
  const read = (r, c) => { const n = formerly(r, tag, place) ? null : lent(clean(r, tag, c, place), tag, place, c); return formerly(n, tag, place) || another(n, tag, place) || coined(n) ? null : n; };
  if (labels) for (const c of from) { const r = labels[c]; if (r && (wd = read(r, c))) { wdRaw = r; break; } }
  // the title of its article; not where that says more than the label does ("municipality of", "and suburbs")
  let title = null, titleRaw = null;
  if (place.titles && !place.code) for (const c of from) { const r = place.titles[c]; if (r && (title = read(r, c))) { titleRaw = r; break; } }
  if (title && wd && KEYS[tag]?.[0][0] === STANDIN && wdRaw.search(STANDIN) >= 0) wd = title; // Goyty is ГӀойтӀа on its own page, and was ГIойта on a list
  const called = title; // even where the label is preferred, the title finds the place
  // one that had a word for the district taken off it (Kabupatèn Sidaarja, Canar Province) gives way to one that is the name as it stands
  const worn = (raw) => { const plain = raw?.replace(/\s*[(,،].*$/u, ''); return !!plain && !place.area && unkind(plain, tag, place) !== plain; }, wdWorn = worn(wdRaw), titleWorn = worn(titleRaw);
  if (tag === 'jv' && title && wd && titleWorn && !wdWorn) title = null; // only there: elsewhere the label may have a word of the kind we do not know
  // سن for Sun City: the article is titled "Sun (Arizona)", and the label has the whole name
  if (tag === 'ar' && title && wd && !place.area && / City$/.test(place.name) && / سيتي$/u.test(wd) && !/سيتي|مدينة/u.test(title)) title = null;
  // but in Persian and Urdu "Boyne City" where the label is only "Boyne", if every word of it is the place's own
  const fuller = title && wd && /^(fa|ur)$/.test(tag) && words(title).length <= words(place.name).length && title.replace(/[\s-]/g, '') !== wd.replace(/[\s-]/g, '') && allItsOwn(title, tag, place);
  if (title && wd && title.split(/[\s-]+/).length > wd.split(/[\s-]+/).length && !fuller && !(/ (City|Town|Village)$/.test(place.name) && fold(title) === fold(place.name))) title = null;
  // the Chinese encyclopedia is one for all, with Dubai under its name in Taiwan; a label is for one kind of reader
  if (wd && /^zh/.test(tag) && from.slice(0, 2).some((c) => labels[c] === wdRaw)) title = null;
  // Moscou in Brazil, Moscovo in Portugal: the article has one title for both, the labels one for each
  if (title && tag === 'pt' && place.links >= 60 && labels['pt-br'] && labels.pt && labels['pt-br'] !== labels.pt) {
    const [mine, theirs] = ['pt-br', 'pt'].map((c) => clean(labels[c], tag, c, place)), plain = /^[ -~À-ÿ’]+$/;
    if (mine && theirs && mine !== theirs && plain.test(mine) && plain.test(theirs) && (title === mine || title === theirs) && apart(mine, 'pt', theirs, 'pt') < 0.7) title = null;
  }
  // Chongqing in Brazil, though the article is titled Xunquim, and Ningbo, not Liampó: the encyclopedia's writers put into Portuguese
  // many names that Brazil reads as the world writes them. The label written for Brazil wins where it is the place's own name and the title is not
  // (asked for Brazil, which reads its own label first; not where Portuguese is the place's own language, and the title is the name at home)
  if (title && tag === 'pt' && from[0] === 'pt-br' && labels?.['pt-br'] && !/^(BR|PT|AO|MZ|CV|GW|ST|TL|MO)$/.test(place.cc)) {
    const mine = clean(labels['pt-br'], tag, 'pt-br', place), own = [place.name, labels.en, labels.mul, place.titles?.en].filter(Boolean).map(fold);
    if (mine && fold(mine) !== fold(title) && own.includes(fold(mine)) && !own.includes(fold(title))) title = null;
  }
  let alts = [];
  if (names) for (const c of gn) for (const a of names) if (a[0] === c) { const n = clean(a[1], tag, c, place); if (n && !formerly(n, tag, place) && (!ABBREVIATION.test(n) || scriptOf(n) !== 'Latn')) alts.push([n, a[2], a[3]]); }
  // Lake City for a small town that somebody knows so, not "Thành phố Lake"
  if (wd && !title && place.links < 60 && / City$/.test(place.name) && /^(Thành phố|Kota|Kutha|Bandar\S*( Raya)?) /i.test(wd)) wd = alts.find((a) => fold(a[0]) === fold(place.name))?.[0] ?? wd;
  let kana = [];
  if (tag === 'ja' && place.cc === 'JP') { // GeoNames files readings (さっぽろ) among the names
    kana = alts.filter((a) => KANA.test(a[0])).map((a) => a[0]);
    const rest = alts.filter((a) => !KANA.test(a[0]));
    if (rest.length || (wd && !KANA.test(wd))) alts = rest; else kana = [];
  }
  // 洛门镇, "Luomen Town": without the word for town, if GeoNames knows it so (it is part of the name of 景德镇)
  if (place.cc === 'CN' && !place.area && /^(zh|yue)/.test(tag)) { const bare = (n) => (n && /^.{2,}[乡鄉镇鎮]$/u.test(n) && alts.some((a) => a[0] === n.slice(0, -1)) ? n.slice(0, -1) : n); wd = bare(wd); title = bare(title); }
  const same = wd && alts.some((a) => fold(a[0]) === fold(wd)), preferred = alts.find((a) => a[1])?.[0];
  let name, src;
  if (fixed === null) return null; // looked into, and no name was found
  if (fixed) [name, src] = [fixed, 'exonym'];
  else if (tag === 'en' && place.code) [name, src] = [place.name, 'geonames']; // regions: Crimea and Tibet, not their official titles
  // (and in French, the accents, hyphens and capitals: Hyderabad where the label is still Hyderâbâd, Ksar El Kébir, Île Tsing Yi. A French
  // reader reported 32 such names, and the title was the right one in each. Other languages' titles are not all written by hand. Not where
  // the label begins small: that is a word for what the place is, "district spécial de Liuzhi", and is taken off below)
  else if (title) [name, src] = wd && fold(wd) === fold(title) ? [title.includes('\u200c') || tag === 'ja' || (tag === 'ar' && hamzas(title) >= hamzas(wd) && title.replace(/\p{L}/gu, '') === wd.replace(/\p{L}/gu, '')) /* أم كدادة, where the label is ام كدادة: written by hand, the title has the hamza; but مولاي إدريس, where only the label has */ || (tag === 'fr' && !/^\p{Ll}/u.test(wd)) || (wdWorn && !titleWorn) ? title : wd, 'wikidata'] /* サンディエゴ, not サン・ディエゴ: how to divide a name is settled in the encyclopedia */ : [title, 'title'];
  else if (wd && (place.links >= 10 || same || !preferred)) [name, src] = [wd, 'wikidata'];
  else if (preferred) [name, src] = [preferred, 'geonames'];
  else { const a = alts.find((x) => !x[2]) ?? alts[0]; if (a) [name, src] = [a[0], 'geonames']; }
  // nothing better than "Municipality of Solna": then what it is the municipality of, if that is this town
  if (!name && labels && !place.area && !place.iso) for (const c of from) { const n = labels[c] && !place.lent?.has(c) && clean(labels[c], tag, c, place, true); if (n && !formerly(n, tag, place) && apart(n, tag, place.name, 'en') < 0.45) { [name, src] = [n, 'wikidata']; break; } }
  // a region that would go without: its label less the word for what it is, which is not a town's name and is a region's. ولاية كابل is Kabul's province, محافظة بيروت Beirut's
  // (and where GeoNames has the same name without its hamza: الإسكندرية, not الاسكندرية)
  if (labels && place.area && !place.iso && tag === 'ar' && !fixed && (!name || src === 'geonames')) for (const c of from) { const n = labels[c] && clean(labels[c], tag, c, place, true); if (n && !formerly(n, tag, place) && (!name || fold(n) === fold(name))) { [name, src] = [n, 'wikidata']; break; } }
  if (!name) return null;
  // names are written with a capital in every language here with Latin letters: "trueno" is a word, "districte de Búzi" says what it is
  if (!fixed && !/\p{Lu}|\d/u.test(name) && scriptOf(name) === 'Latn') { if (fold(name) !== fold(place.name)) return null; name = place.name; }
  if (!fixed && /^(fr|it|ca|es|pt|gl|oc)$/.test(tag)) name = name.replace(/^(?!(?:al|as|el|es|la|le|les|los|os|sa|ses)\b)\p{Ll}[\p{Ll} ]*? (?:de |di |d['’]|du |da |do )(?=\p{Lu})/u, '');
  // a French or Spanish name begins large, whatever the label does (Distrito 6 de Marsella): Île Tsing Yi, District Centre-Ouest, Al-Jubayl; not eMbalenhle, written so on purpose
  if (!fixed && (tag === 'fr' || tag === 'es') && !place.area && /^\p{Ll}(?!\p{Lu})/u.test(name)) name = name[0].toLocaleUpperCase(tag) + name.slice(1); // a region after its town stays as it was: Nouméa, province Sud
  if (!fixed) name = dyet(name, tag, place.cc);
  const raw = /^(zh-Hant|yue)$/.test(tag) ? wd : wdRaw; // as it came, it may be in the other letters
  const others = [...new Set([raw, wd, called, ...alts.map((a) => a[0]), ...kana])].filter((n) => n && n !== name && !(fixed && /^(fa|ur)$/.test(tag) && apart(n, tag, place.name, 'en') > 0.45) && !place.fix?.not?.includes(n)); // nor found under the name that was another town's: Pinrang under 平壤, Pyongyang, which sounds the same
  // what the other source would have said, for the audit
  const rival = src === 'exonym' || title ? undefined : src === 'wikidata' ? preferred ?? alts[0]?.[0] : wd ?? undefined;
  return { name, src, others, rival: rival === name ? undefined : rival, sure: !!title, label: wd && wd !== name ? wd : undefined, called: called && called !== name ? called : undefined };
}
