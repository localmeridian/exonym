# Why it is made this way

## The shape of the data

A page needs four things from a gazetteer: find a place by name, name a point, look up an id, and show it all in the reader's language. The usual ways to cut up such data each serve one of these. Files by country are useless for a search; squares of a map are full in Bavaria and empty at sea; a file for each language is too big to open in a page.

Exonym puts all the places on **one line** that stays close to itself on the ground (a Hilbert curve), and numbers them. Everything else is a sorted list that points into that line, and every list is cut into pieces of about 12 KB. So there is one way of finding anything: look up the cut, read the piece. A dense country has many pieces and an ocean none, and names in a language are only a list of rows and words, so a language costs what it has to say, and no more. A 134th language would add nothing to what readers of the others download.

**A language's list holds only its exceptions.** Most places have no name of their own in most languages. A French reader sees "Aberdeen" because that is its name, not because anyone filed a French one. Each language keeps the names that differ from what its reader would be shown anyway.

**One search index for all languages.** There used to be one for each, which is smaller for each reader, but then "Bombay" on an English page found a village in New Zealand. In one index every name works everywhere, and a search reads one or two pieces instead of one for each language.

**The same code folds the names and the query.** The build imports `lib/text.js`, the file the page uses. An index and a query that disagree about one letter fail silently, for the people who use that letter.

**Big places are in memory.** The 8,000 biggest places are one file. They answer at once as someone types, and smaller places join when their piece arrives.

## Choosing names

- GeoNames says which places exist. Each has at most one Wikidata item, which must be called what GeoNames calls the place, or be widely written about. Links can be wrong on either side (Geneva's led to an office in Geneva), so both sides' links are tried, and then an item of the same name close by.
- For each language: our corrections, then the title of the place's Wikipedia article in that language, which people who write in it have read and argued over. Where there is no article, the Wikidata label if the place is well known or GeoNames agrees, then GeoNames' preferred name, and then what is left. Names marked historic or colloquial are kept for search, and never shown.
- Labels are cleaned of what belongs to an encyclopedia: "(Spain)", ", Illinois", "Municipality of", 市. "City" stays where it tells a city from its country, or is part of its name.
- Which languages are local to a place comes from GeoNames, from Wikidata's official languages of the region, and from a table of our own in `tools/local.mjs`.

## Where names are disputed

We follow what the large map services do. Countries are called what Unicode CLDR calls them. In areas under dispute, a label gives the place and its region and no country. All the local names of a place are kept and given alike. The atlas draws no borders. These choices are data (`data/corrections.json`), not code, so another site can choose otherwise.

## The atlas

Every word on the globe is a name from the data, and the interface is in 18 languages. When a place is chosen, the globe opens from a sphere into a map of the whole world centred on that place: an azimuthal projection with r = sin(kc)/k, where k goes from 1 (a globe) to ½ (Lambert's equal-area map). Each language's name is written where that language is spoken. A language is given one spot, or a few for one spoken on several continents; it is a place to write a word, and not a claim about where its speakers live or belong.

Ink is the name used there. A colour is a different name. Names are grouped by how they sound (consonants by where the mouth makes them, vowels counting for little), so Wien and Vienna are one, and Bécs another. That is a rule of thumb, and the atlas says so.

It has no libraries: a canvas, about 600 lines, and coastlines of 11, 87 or 533 KB, by how close you look.

## A release

1. `npm run fetch -- --fresh`, `npm run build`, an audit round if there is time for one, `npm test`.
2. `node tools/release.mjs v0.2.0` packs the library and data, and names the file and its hash in `data/VERSION`.
3. Commit, tag, and publish the archive with the release: `gh release create v0.2.0 raw/release/exonym-v0.2.0.tar.gz`.
4. Push. Cloudflare runs `build.sh`, which downloads the release, checks its hash, and puts the atlas at localmeridian.net/exonym.

Neither source keeps its old versions, so each archive carries `SNAPSHOT.json`, with the date and hash of every file it was built from.
