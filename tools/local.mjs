// Which languages name a place from the inside.
//
// Every language official or native somewhere counts, and all their names are kept. Where one must come
// first, it is the most widely spoken local language that is written there. The default is the country's
// first language in GeoNames; MAIN holds what differs, by country or by region (GeoNames admin1 code).
import { LANGUAGES, atHome } from './languages.mjs';
const REGIONAL = LANGUAGES.filter((l) => l.regional);
const MAIN = {
  AF: 'fa', ...by('AF', { ps: '28 29 36 37 18 23 10 39 34 17' }),
  IN: 'hi', ...by('IN', { bn: '28 26', te: '40 02', ta: '25 22', ne: '29', pa: '23', or: '21', mr: '16', ml: '13 14', kn: '19', ur: '12', gu: '09 52', as: '03', en: '20 31 18 17 33 30 41' }),
  PK: 'ur', ...by('PK', { sd: '05', ps: '03' }),
  CN: 'zh-Hans', ...by('CN', { bo: '14', ug: '13' }),
  HK: 'zh-Hant', MO: 'zh-Hant', TW: 'zh-Hant', SG: 'en',
  ET: 'am', ...by('ET', { om: '51', so: '52', ti: '53' }), ER: 'ti',
  LK: 'si', ...by('LK', { ta: '38 37' }),
  IQ: 'ar', ...by('IQ', { ckb: '11 08 05 19' }),
  BE: 'nl', ...by('BE', { fr: 'WAL BRU' }),
  CH: 'de', ...by('CH', { fr: 'VD NE JU GE FR VS', it: 'TI' }),
  CA: 'en', 'CA.10': 'fr',
  ES: 'es', ...by('ES', { ca: '56 07', gl: '58' }),
  ZA: 'en', ...by('ZA', { zu: '02 06 07', xh: '05', af: '11 08' }), // by the home language of most in each province
  LU: 'lb', NO: 'nb', SJ: 'nb', ME: 'sr-Latn', XK: 'sq', KM: 'fr', TD: 'fr', DJ: 'fr', PH: 'tl', TL: 'pt', PW: 'en', VA: 'it', BI: 'fr', RW: 'rw', MG: 'mg', AW: 'nl',
};
function by(cc, langs) {
  return Object.fromEntries(Object.entries(langs).flatMap(([l, codes]) => codes.split(' ').map((c) => [`${cc}.${c}`, l])));
}

// Further languages at home in a whole country or region, beyond what Wikidata records place by place.
const ALSO = {
  NZ: ['mi'], IE: ['ga'], 'GB.WLS': ['cy'], 'GB.SCT': ['gd'], 'GB.NIR': ['ga'], 'FR.53': ['br'], 'FR.94': ['co'], 'FI.19': ['se'], 'US.HI': ['haw'],
  ZA: ['en', 'af'], 'ZA.11': ['en', 'xh'], 'ZA.02': ['en'],
  LU: ['fr', 'de'], IL: ['ar'], CY: ['tr'], BY: ['ru'], KZ: ['ru'], KG: ['ru'], AF: ['fa', 'ps'], LK: ['si', 'ta'], RS: [], 'ES.56': ['es'], 'ES.07': ['es'], 'ES.58': ['es'],
  'ES.59': ['eu'], 'ES.32': ['eu'], 'ES.60': ['ca'], 'BE.BRU': ['nl'], 'CH.FR': ['de'], 'CH.VS': ['de'], 'CH.GR': ['rm'], 'CN.14': ['zh-Hans'], 'CN.13': ['zh-Hans'],
  'IN.12': ['hi'], 'UA.11': ['ru', 'crh'], 'GE.02': ['ab'], MA: [], GL: ['da'], FO: ['da'], PY: ['gn'],
};

// Languages a country's signs and offices write its names in that GeoNames does not list for it: Algeria's Latin spellings are French
const WRITTEN = { DZ: ['fr'] };
/** Whether a country writes its own names in this language too: one GeoNames lists for it (a long list is a census, not its road signs), or one above. */
export const writtenThere = (cc, countryLangs, tag) => [...(countryLangs.length <= 8 ? countryLangs : []), ...(WRITTEN[cc] ?? [])].some((l) => tidy(l) === tag);

const FIX = { no: 'nb', zh: 'zh-Hans', cmn: 'zh-Hans', 'zh-tw': 'zh-Hant', 'zh-hk': 'zh-Hant', 'zh-cn': 'zh-Hans', 'fa-af': 'fa', prs: 'fa', fil: 'tl', 'ca-valencia': 'ca', 'de-ch': 'de', ber: 'kab' };
export const tidy = (l) => FIX[l.toLowerCase()] ?? (l.startsWith('zh-') ? l : l.split('-')[0]);

// Cities where most people speak another language than the province around them, by the census: Karachi, St. Antoni in Fribourg, and Xinjiang's northern and railway cities
const CITY = { 1174872: 'ur', 2658826: 'de', ...Object.fromEntries([1529102, 1529195, 1529401, 1529085, 1529569, 1529376, 1529484, 8521718].map((id) => [id, 'zh-Hans'])) };

/** The languages of a place, its main one first. `official` is what Wikidata lists for its region. */
export function languagesOf(p, a1, countryLangs, official = []) {
  const { cc } = p;
  const main = CITY[p.id] ?? MAIN[`${cc}.${a1}`] ?? MAIN[cc] ?? tidy(countryLangs[0] || 'en');
  const rest = [...(CITY[p.id] ? [MAIN[`${cc}.${a1}`]] : []), ...(ALSO[`${cc}.${a1}`] ?? ALSO[cc] ?? []), ...REGIONAL.filter((l) => atHome(l, { cc, a1, lat: p.lat, lon: p.lon })).map((l) => l.tag)];
  // a long list for a region is a census, not its road signs
  const off = official.length <= 4 && cc !== 'IN' ? official.map(tidy) : [];
  return { main, all: [...new Set([main, ...off, ...rest])], known: new Set([main, ...off, ...rest, ...countryLangs.map(tidy)]) };
}
