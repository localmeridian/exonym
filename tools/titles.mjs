// The titles of each place's Wikipedia articles. A title has been read and argued over by people who write in
// that language, where a Wikidata label may be one bot's guess, so where the sources disagree a title settles
// it (tools/choose.mjs).

/** The items worth asking about: places of some size, or written about in several languages. */
export function worthTitles(pops, sitelinks, facts) {
  const num = (s) => parseInt(s.replace(/\D/g, ''), 10) || 0, q = (s) => s.slice(s.lastIndexOf('/') + 1, -1), want = new Set();
  for (const [g, i, n] of sitelinks) { const p = pops.get(g.slice(1, -1)); if (p != null && num(n) >= 4 && (p >= 5000 || num(n) >= 15)) want.add(q(i)); }
  for (const [i, n] of facts) if (num(n) >= 8) want.add(q(i));
  return [...want].sort();
}

/** Some wikis' names are not the code Wikidata uses for labels in that language. */
const CODES = { no: 'nb', 'zh-yue': 'yue', 'zh-min-nan': 'nan', 'be-tarask': 'be-tarask', als: 'gsw', 'bat-smg': 'sgs', 'fiu-vro': 'vro' };
/** An article's address → [language code, title], or null for anything but a Wikipedia. */
export function article(url) {
  const m = /^<?https:\/\/([a-z-]+)\.wikipedia\.org\/wiki\/([^>]+)>?$/.exec(url);
  if (!m || m[1] === 'simple') return null;
  try { return [CODES[m[1]] ?? m[1], decodeURIComponent(m[2]).replaceAll('_', ' ')]; } catch { return null; }
}

/** GeoNames' link to an article → the same address as Wikidata writes it, in each way it might be, or [] if it isn't one. */
export function addresses(link) {
  const m = /^https?:\/\/([a-z-]+)\.(?:m\.)?wikipedia\.org\/wiki\/([^?#]+)$/.exec(link);
  if (!m) return [];
  let title; try { title = decodeURIComponent(m[2]).replaceAll(' ', '_').replace(/["<>\\^`{|}]/g, ''); } catch { return []; }
  const a = `https://${m[1]}.wikipedia.org/wiki/` + encodeURIComponent(title[0].toUpperCase() + title.slice(1)).replace(/%(2F|3A|3B|40|24|2C)/g, decodeURIComponent).replaceAll("'", '%27');
  return [...new Set([a, a.replace(/[(),!*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())])];
}
/** One spelling of an address, to compare by. */
export const sameAddress = (a) => { try { return decodeURIComponent(a.replace(/^<|>$/g, '')); } catch { return a; } };
