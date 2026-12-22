// The languages Exonym names places in.
//
//   tag       BCP 47, as a page would ask for it
//   from      Wikidata label codes to read, best first (default: the tag)
//   gn        GeoNames codes to read, best first (default: the tag)
//   of        for a variety of another language here: only the names that differ from that one's are kept
//   at        where the language lives, for the atlas: [lat, lon] pairs, its heartland first.
//             One point stands for a whole people, so these are places to write a word, not claims.
//
// The script comes from the platform's own CLDR data (Intl.Locale.maximize), here and in the browser.
const L = (tag, at, more = {}) => ({ tag, at, from: [tag], gn: [tag], ...more });
export const LANGUAGES = [
  // Europe
  L('en', [[52.6, -1.4], [39.5, -98], [-26, 134]], { from: ['en', 'en-gb', 'en-us', 'en-ca'] }),
  L('fr', [[46.8, 2.4], [48.5, -73], [14.5, -8]]),
  L('de', [[51, 10.3]]),
  L('es', [[40, -3.8], [23.5, -102.5], [-34.5, -64]]),
  L('pt', [[-11, -51], [39.6, -8.2]], { from: ['pt-br', 'pt'] }), L('pt-PT', [[39.6, -8.2]], { from: ['pt', 'pt-br'], gn: ['pt'], of: 'pt' }), // as browsers have it, pt is Brazil's
  L('it', [[42.8, 12.6]]),
  L('nl', [[52.2, 5.5]]),
  L('ca', [[41.6, 1.6]]),
  L('eu', [[43.1, -2.4]]),
  L('gl', [[42.7, -8]]),
  L('oc', [[44, 2.2]]),
  L('br', [[48.2, -3.2]]),
  L('ga', [[53.4, -8.3]]),
  L('gd', [[57.3, -5]]),
  L('cy', [[52.4, -3.7]]),
  L('sv', [[60.5, 15]]),
  L('nb', [[61.2, 9]], { from: ['nb', 'no'], gn: ['nb', 'no'] }),
  L('nn', [[60.8, 6]]),
  L('da', [[56, 9.4]]),
  L('is', [[64.9, -18.6]]),
  L('fo', [[62, -6.9]]),
  L('fi', [[62.8, 26]]),
  L('se', [[69.2, 24.5]]),
  L('et', [[58.7, 25.6]]),
  L('lv', [[56.9, 25.2]]),
  L('lt', [[55.3, 23.8]]),
  L('pl', [[52.1, 19.4]]),
  L('cs', [[49.8, 15.2]]),
  L('sk', [[48.7, 19.5]]),
  L('hu', [[47.1, 19.2]]),
  L('sl', [[46.1, 14.7]]),
  L('hr', [[45.3, 16.2]]),
  L('bs', [[44.1, 17.8]]),
  L('sr', [[43.9, 20.9]]),
  L('mk', [[41.6, 21.7]]),
  L('sq', [[41.1, 20]]),
  L('bg', [[42.7, 25.2]]),
  L('ro', [[45.8, 25]]),
  L('el', [[39.2, 22.2]]),
  L('mt', [[35.9, 14.4]]),
  L('lb', [[49.8, 6.1]]),
  L('uk', [[49.2, 31.4]]),
  L('be', [[53.6, 28]]),
  L('ru', [[56.5, 40], [61, 95]]),
  L('tt', [[55.4, 50.8]]),
  L('ba', [[54.2, 56.8]]),
  L('cv', [[55.6, 47.2]]),
  L('fy', [[53.1, 5.8]]),
  L('rm', [[46.6, 9.6]]),
  L('co', [[42.2, 9.1]]),
  L('sc', [[40.1, 9]]),
  L('crh', [[45.1, 34.2]]),
  L('eo', []),
  L('la', []),
  // The Caucasus and western and central Asia
  L('tr', [[39.2, 33.5]]),
  L('ku', [[37.8, 41.5]]),
  L('ckb', [[35.7, 45.3]]),
  L('ka', [[42, 43.6]]),
  L('hy', [[40.3, 44.9]]),
  L('ab', [[43.1, 41]]),
  L('os', [[42.8, 44.2]]),
  L('ce', [[43.3, 45.7]]),
  L('az', [[40.4, 48.3]]),
  L('he', [[31.6, 34.9]]),
  L('ar', [[24.5, 45], [27, 30], [32, 2.5]]),
  L('fa', [[32.8, 54]]),
  L('ps', [[33, 66.5]]),
  L('tg', [[38.7, 70.8]]),
  L('uz', [[41.2, 64.2]]),
  L('tk', [[39.2, 59]]),
  L('kk', [[48.5, 67.5]]),
  L('ky', [[41.4, 74.6]]),
  L('ug', [[40.5, 82.5]]),
  // South Asia
  L('ur', [[30.2, 71]]),
  L('sd', [[26.3, 68.6]]),
  L('pa', [[31, 75.4]]),
  L('hi', [[26.4, 79.6]]),
  L('ne', [[28.2, 84.2]]),
  L('gu', [[22.6, 71.6]]),
  L('mr', [[19.4, 75.6]]),
  L('bn', [[23.8, 90]]),
  L('as', [[26.5, 93]]),
  L('or', [[20.6, 84.6]]),
  L('te', [[16.8, 79.6]]),
  L('kn', [[14.6, 75.9]]),
  L('ta', [[10.9, 78.4]]),
  L('ml', [[10, 76.4]]),
  L('si', [[7.6, 80.8]]),
  L('dv', [[3.5, 73.3]]),
  L('dz', [[27.4, 90.4]]),
  // East and south-east Asia
  L('bo', [[31.2, 89]]),
  L('mn', [[46.8, 103.5]]),
  L('sah', [[64, 126]]),
  L('zh-Hans', [[33.5, 110]], { from: ['zh-cn', 'zh-hans', 'zh-sg', 'zh-my', 'zh', 'zh-hant', 'zh-tw', 'zh-hk'], gn: ['zh-Hans', 'zh-CN', 'zh', 'zh-Hant'] }),
  L('zh-Hant', [[23.8, 121]], { from: ['zh-tw', 'zh-hant', 'zh-hk', 'zh-mo', 'zh', 'zh-hans', 'zh-cn'], gn: ['zh-Hant', 'zh-TW', 'zh', 'zh-CN'] }),
  L('yue', [[22.8, 113.2]]),
  L('ja', [[36.4, 138.4]]),
  L('ko', [[36.5, 127.9]]),
  L('vi', [[15.8, 107.8]]),
  L('th', [[15.6, 101]]),
  L('lo', [[19, 102.6]]),
  L('km', [[12.7, 105]]),
  L('my', [[20.6, 95.8]]),
  L('ms', [[4.2, 102.2]]),
  L('id', [[-2.5, 112]]),
  L('jv', [[-7.4, 110.6]]),
  L('tl', [[14.8, 121]]),
  // Africa
  L('am', [[10.6, 38.4]]),
  L('ti', [[14.8, 39]]),
  L('om', [[7.8, 39.8]]),
  L('so', [[4.2, 45.6]]),
  L('sw', [[-5.8, 36]]),
  L('rw', [[-2, 29.9]]),
  L('ln', [[-0.8, 20.5]]),
  L('ha', [[11.6, 8.4]]),
  L('yo', [[7.9, 4]]),
  L('ig', [[6, 7.4]]),
  L('wo', [[14.9, -15.6]]),
  L('zu', [[-28.6, 31]]),
  L('xh', [[-32, 27.4]]),
  L('af', [[-30.4, 21.6]]),
  L('mg', [[-19.6, 46.6]]),
  L('kab', [[36.6, 4.4]]),
  // The Americas and the Pacific
  L('nv', [[36.2, -109.6]]),
  L('nah', [[19.6, -98]]),
  L('ht', [[19, -72.4]]),
  L('qu', [[-12.8, -73.4]]),
  L('ay', [[-17, -68.4]]),
  L('gn', [[-23.6, -57]]),
  L('kl', [[67, -51.5]]),
  L('haw', [[20.6, -156.6]]),
  L('mi', [[-38.4, 176.2]]),
  L('sm', [[-13.7, -172.2]]),
];

// Regional languages. Most of what is recorded for these is the national language's name copied by a program, so a name
// is kept only if it is a spelling of their own; or, at home, if they have an article by that name.
//
// Left out, as nearly all that is recorded for them is a copy: Banjar, Bikol, Buginese, Chewa, Fula, Ganda, Hiligaynon,
// Ilocano, Kikuyu, Nauruan, Northern Sotho, Papiamento, Shona, Tswana, Waray.
//
//   home      where the language is at home: countries or GeoNames regions; its names there are local names
//   within    and only inside this box: [south, west, north, east]
//   reach     how many km from there an ordinary town is still one they would speak of (default: 400)
const R = (tag, at, home = '', more = {}) => L(tag, [at], { regional: true, home: home.split(' ').filter(Boolean), ...more });
LANGUAGES.push(
  // Europe
  R('ast', [43.3, -5.9], 'ES.34'), R('an', [42.3, -0.3], 'ES.52'), R('ext', [40, -6.2], 'ES.57'), R('mwl', [41.5, -6.3]),
  R('scn', [37.5, 14.1], 'IT.15'), R('nap', [40.9, 14.6], 'IT.04'), R('vec', [45.6, 12], 'IT.20'), R('lmo', [45.6, 9.6], 'IT.09 CH.TI'), R('pms', [44.9, 7.8], 'IT.12'),
  R('lij', [44.4, 8.9], 'IT.08'), R('fur', [46.1, 13.2], 'IT.06'), R('lld', [46.6, 11.8]), R('egl', [44.6, 10.8], 'IT.05', { from: ['egl', 'eml'], gn: ['egl', 'eml'] }),
  R('frp', [45.7, 7.2], 'IT.19'), R('wa', [50.4, 5.2], 'BE.WAL'), R('pcd', [50, 2.5], 'FR.32'),
  R('nds', [53.2, 9.3], 'DE.10 DE.06 DE.12 DE.04 DE.03'), R('gsw', [47.1, 8.2], 'AT.08 CH.ZH CH.ZG CH.UR CH.TG CH.SO CH.SZ CH.SH CH.SG CH.OW CH.NW CH.LU CH.GL CH.BE CH.BS CH.BL CH.AR CH.AI CH.AG'),
  R('bar', [48, 13], 'AT DE.02', { within: [46.3, 10.95, 49.4, 17.2] }), R('li', [51.1, 5.9], 'NL.05'), R('vls', [51, 3], 'BE.VLG', { within: [50.6, 2.5, 51.4, 3.45] }), R('zea', [51.5, 3.8], 'NL.10'),
  R('frr', [54.7, 8.7], 'DE.10', { within: [54.4, 8, 55.1, 9.1] }), R('hsb', [51.2, 14.4], 'DE.13', { within: [51, 14, 51.5, 15.1] }), R('dsb', [51.8, 14.3], 'DE.11', { within: [51.4, 13.9, 52.1, 14.8] }),
  R('szl', [50.4, 18.6], 'PL.83 PL.79'), R('csb', [54.3, 18], 'PL.82', { within: [53.7, 16.9, 54.9, 18.9] }), R('sco', [55.8, -3.8], 'GB.SCT'), R('kw', [50.3, -4.9], 'GB.ENG', { within: [49.8, -6.5, 50.95, -4.2] }), R('gv', [54.2, -4.5], 'IM'),
  R('sgs', [55.9, 22.2], 'LT.63 LT.58'), R('ltg', [56.4, 27.2], 'LV', { within: [55.6, 26.2, 57.2, 28.3] }), R('vro', [57.8, 27], 'EE.21 EE.12'), R('olo', [61, 33], 'RU.28'), R('vep', [60.6, 34.8]), R('sma', [64.5, 13.5], 'NO SE', { within: [62, 10, 66, 17.5] }), R('smn', [68.9, 27], 'FI.19', { within: [68.2, 25, 69.8, 29] }),
  R('rue', [48.8, 22.3]), R('yi', [50.5, 26]), R('lad', [40.6, 23]), R('gag', [46.3, 28.7]),
  // Russia and the Caucasus
  R('mdf', [54.2, 43.8], 'RU.46'), R('myv', [54.4, 45.5], 'RU.46'), R('mhr', [56.6, 48.2], 'RU.45'), R('mrj', [56.3, 46.6], 'RU.45'), R('udm', [57, 53], 'RU.80'), R('kv', [62.5, 53], 'RU.34'), R('xal', [46.3, 44.5], 'RU.24'), R('bxr', [52.5, 108.5], 'RU.11'), R('tyv', [51.7, 94.4], 'RU.79'),
  R('av', [42.4, 46.8], 'RU.17'), R('lez', [41.6, 48], 'RU.17'), R('krc', [43.5, 42.5], 'RU.27 RU.22'), R('kbd', [43.5, 43.6], 'RU.22'), R('ady', [44.8, 40], 'RU.01'), R('inh', [43.2, 45], 'RU.19'), R('xmf', [42.5, 41.9], 'GE.71'),
  // Western Asia and north Africa
  R('arz', [28.5, 30.8], 'EG'), R('ary', [32.5, -6.5], 'MA'), R('zgh', [31, -7], 'MA'), R('azb', [38, 46.8], 'IR.33 IR.01 IR.32 IR.36'), R('glk', [37.2, 49.5], 'IR.08'), R('mzn', [36.4, 52.3], 'IR.35'), R('lrc', [33.5, 48.4], 'IR.23'), R('zza', [39, 40], 'TR.62 TR.12', { from: ['diq'], gn: ['diq', 'zza'] }), R('tly', [38.7, 48.6], 'AZ.29 AZ.30 AZ.31 AZ.32 AZ.08'), R('kaa', [43, 59.5], 'UZ.09'),
  // South Asia
  R('pnb', [31.2, 73.5], 'PK.04'), R('bho', [25.8, 84], 'IN.34', { within: [24.5, 83, 27.6, 85.3] }), R('mai', [26.2, 86], 'IN.34', { within: [25.3, 85.2, 26.9, 88] }), R('ks', [34, 74.8], 'IN.12'), R('sat', [23.6, 86.5], 'IN.38'), R('new', [27.7, 85.3], 'NP', { within: [27.5, 85.1, 27.85, 85.6] }), R('gom', [15.4, 74], 'IN.33'), R('sa', [23.5, 78]),
  // East and south-east Asia
  R('nan', [24.5, 119], 'TW CN.07'), R('cdo', [26.1, 119.3], 'CN.07', { within: [25.4, 118, 27.4, 120.6] }), R('hak', [24.3, 115.9]), R('za', [23.5, 107.8], 'CN.16'), R('shn', [21, 98], 'MM.11'),
  R('su', [-7, 107.5], 'ID.30 ID.33'), R('min', [-0.7, 100.5], 'ID.24'), R('ban', [-8.4, 115.1], 'ID.02'), R('ace', [4.8, 96.5], 'ID.01'),
  R('ceb', [9.8, 123.8], 'PH.07 PH.10 PH.11'), R('pam', [15.1, 120.7], 'PH.03'),
  // Africa
  R('st', [-29, 28], 'LS ZA.03'), R('ak', [6.6, -1.4], 'GH', { from: ['ak', 'tw'], gn: ['ak', 'tw'] }), R('bm', [12.8, -7], 'ML'),
  // The Americas and the Pacific
  R('chr', [35.7, -95], 'US.OK'), R('chy', [45.6, -106.7]), R('iu', [63.7, -75], 'CA.14', { reach: 1500 }), R('jam', [18.1, -77.3], 'JM'), R('tpi', [-6, 145], 'PG'), R('fj', [-17.8, 178], 'FJ'), R('to', [-21.2, -175.2], 'TO'), R('ty', [-17.6, -149.4], 'PF'), R('ch', [13.5, 144.8], 'GU MP'),
);
/** Is this regional language at home here? */
export const atHome = (l, p) => !!l.home?.some((h) => h === p.cc || h === `${p.cc}.${p.a1}`) && (!l.within || (p.lat >= l.within[0] && p.lat <= l.within[2] && p.lon >= l.within[1] && p.lon <= l.within[3]));
