# Why it is made this way

## The shape of the data

A page needs four things from a gazetteer: find a place by name, name a point, look up an id, and show it all in the reader's language. The usual ways to cut up such data each serve one of these. Files by country are useless for a search; squares of a map are full in Bavaria and empty at sea; a file for each language is too big to open in a page.

Exonym puts all the places on **one line** that stays close to itself on the ground (a Hilbert curve), and numbers them. Everything else is a sorted list that points into that line, and every list is cut into pieces of about 12 KB. So there is one way of finding anything: look up the cut, read the piece. A dense country has many pieces and an ocean none, and names in a language are only a list of rows and words, so a language costs what it has to say, and no more. One more language adds nothing to what readers of the others download.

**A language's list holds only its exceptions.** Most places have no name of their own in most languages. A French reader sees "Aberdeen" because that is its name, not because anyone filed a French one. Each language keeps the names that differ from what its reader would be shown anyway.

**One search index for all languages.** There used to be one for each, which is smaller for each reader, but then "Bombay" on an English page found a village in New Zealand. In one index every name works everywhere, and a search reads one or two pieces instead of one for each language. The 8,000 biggest places can also be found by the aliases Wikidata notes for them (キエフ for Kyiv). Those are never shown, and one that only one language notes counts for less than a name: Copenhagen is Höfn in Icelandic, but so is Höfn. Of names no longer used, some come from the entries of the cities that used to stand there, and some from our own list, each checked against the Wikipedia in its language ([AUDIT.md](../AUDIT.md)). Countries are known by the reader's name for them, their own and the English one. Only when nothing is found that way does a search read what everyone else calls them, a small file for each alphabet.

**The same code folds the names and the query.** The build imports `lib/text.js`, the file the page uses. An index and a query that disagree about one letter fail silently, for the people who use that letter.

**Big places are in memory.** The 8,000 biggest places are one file. They answer at once as someone types, and smaller places join when their piece arrives.

## Choosing names

- GeoNames says which places exist. Each has at most one Wikidata item, since one wrong item spoils every name it gives. The candidates are the items that say they are that place, the item GeoNames names, the item of the Wikipedia article GeoNames links to, and, where these are missing, obscure or never called what the place is called, an item of the same name close by (`tools/nearby.mjs`). An item that uses the place's name comes before one that doesn't, then one with an article link, then the one most wikis write about. Links can be wrong on either side: Geneva's led to an office in Geneva, Bandung's to a university. Checked against 111,000 places whose item is known, the nearest of the same name differs in 4% within 2 km, almost always the municipality for its village. Failing the same name, one that sounds the same within 3 km will do (Al Manşūrīyah, El Mansouria), if nothing else there does. A town whose item is the district or province around it takes the town's own item, if there is one. The audit asks about what still looks wrong.
- For each language: our corrections, then the title of the place's Wikipedia article in that language, which people who write in it have read and argued over. Where there is no article, the Wikidata label if the place is well known or GeoNames agrees, then GeoNames' preferred name, and then what is left. Names marked historic or colloquial are kept for search, and never shown.
- A village and the commune around it are often two entries under one name, each known in languages the other isn't. A place borrows from an entry of the very same name within 8 km, only for languages it has no name in, and never one that says more than the name does ("Province of Bursa"). Such an entry has no say in which item the place is. Not in East Asia and Vietnam, where one spelling in Latin letters stands for many names.
- Wikidata now gives a name that is the same in most languages once, for all of them (`mul`), and takes the English one away. Whoever asks for English labels no longer sees those places at all: 59,000 settlements, Osasco and Juneau among them. So both are asked for.
- What stands in a town often carries its name, and is the better known of the two: Cluny's abbey, Fossoli's camp, a station in Singapore. Where the entry is called an abbey, a camp or a station and the place is not, the town's own entry of the very same name within 3 km is taken, and nothing is borrowed from the other.
- GeoNames and Wikidata each hold many empty entries made from the other. A town joined to one of those is looked for again close by, under its own name or that and something more: Esslingen is Esslingen am Neckar. Not in China or Japan, where the better known entry is as often the county or the city around it.
- GeoNames gives some suburbs their whole city's population (East Chattanooga, Tempe Junction), and has some towns twice under two spellings (Shertallai, Cherthala). Such a suburb's population counts as not known, and the second town goes. A figure that can't be the place's own is corrected under `pop` in `data/corrections.json`.
- Some languages' articles were filed under the wrong town, or are the translation of a word: Fargo as Jackson in Sinhala, the Turkish town Of as "of" in Telugu. Where a name has no article, is in a script not used there and sounds like nothing else the place is called, it is dropped (`tools/strangers.mjs`).
- About 23,000 Russian names are in GeoNames alone, many of them typed by a program that knew letters and not sounds: Вилсон for Wilson. Where Wikidata has the Russian name of a namesake in the same country, that spelling is used (`tools/namesake.mjs`). One that is plainly spelt letter by letter is dropped. We don't work out spellings ourselves.
- Chinese and Portuguese are written in two ways, but each has one encyclopedia. There a label made for one kind of reader comes before the article's title: 迪拜 in Beijing and 杜拜 in Taipei, Moscou in Brazil and Moscovo in Portugal.
- Many names in traditional Chinese letters have to be made from simplified ones. The usual converter is made for running text and takes parts of a foreign name for words (巴拉瓜裏 for 巴拉瓜里), so in names abroad those letters are put back to the plain form (`hant` in `tools/choose.mjs`).
- Labels are cleaned of what belongs to an encyclopedia: "(Spain)", ", Illinois", "Municipality of", 市. "City" stays where it tells a city from its country, or is part of its name.
- Regional languages, such as Sicilian and Sorbian, need more care. Most of what is recorded for them is the national language's name, copied by a program for tens of thousands of places. So a name is kept only if no national language spells it so, and only for a place near the language's speakers or one that 80 or more Wikipedias write about; in the language's own region, a name spelled the same counts too if there is an article by that name (`tools/regional.mjs`). Fifteen languages had next to nothing left after that, and are not listed. Their labels never help to decide which item a place is.
- Which languages are local to a place comes from GeoNames, from Wikidata's official languages of the region, and from a table of our own in `tools/local.mjs`.

## Where names are disputed

We follow what the large map services do. Countries are called what Unicode CLDR calls them. In areas under dispute, a label gives the place and its region and no country. All the local names of a place are kept and given alike. The atlas draws no borders. These choices are data (`data/corrections.json`), not code, so another site can choose otherwise.

## The atlas

It is a globe, and stays one: an orthographic view of a rigid ball, north up. The spot you take hold of stays under your finger. Every word on it is a name from the data, lying on the ground it names, and the interface is in 18 languages. Which names are written depends only on how close you are, never on how the ball is turned, so nothing flickers or changes places as it moves; from far off there are few, and more come as you come closer.

When a place is chosen, the map stays as near as it was and slides only as far as it must. The place's own name stands in the middle, and what others call it grows out of it on lines, one word at a time, ten or so at once: every word is tied to the place, and says which language it is and, for a script the reader may not know, roughly how it sounds (`lib/say.js`, which stays silent where a script leaves its vowels out). A line leaves on the side where that language is spoken, as nearly as the room allows. A touch anywhere else lets the place go.

There is far more than can be shown, so the most spoken languages come first, and a reader can choose which languages to see, once, for every place. "Most spoken" is not a count of heads. The reader's own language comes first, and then languages by how many people read them who would not as soon read English: Japanese stands above its numbers, and Dutch and Swedish below theirs. The order is a judgement, in one line of `atlas/atlas.js`.

Red means a name that does not go by the sound: it was translated, wholly or in part, or it is another name. `tools/made.mjs` works this out. It looks for the words place names are built of (new, city, lake, north …) on both sides, from the list in `data/words.json`, and compares the sound of the rest: consonants by where the mouth makes them, vowels counting for little. Where Chinese characters travelled as they were (東京, 东京), it says that. Where the sound is neither near nor far, it says nothing. It is a rule of thumb, and the atlas says so.

Names are not spoken aloud. The atlas once used the browser's speech synthesis, but browsers quietly put an English voice in place of one they fail to load: of 53 voices tried in one, about 30, French and German among them, were English under another name. A page cannot be sure of catching that, and a wrong pronunciation is worse than none. Recordings by people (Wikimedia Commons has them for some 13,000 places) would be the way back.

It has no libraries. The ball is painted by a small WebGL shader: white glaze, a blue wash that pools at the coasts, and the lines engravers drew along a shore, which come from each point's distance to the nearest coast, worked out once on the graphics chip. The words are a canvas laid over it, and without WebGL the canvas draws the land too. Coastlines are 11, 87 or 533 KB, by how close you look.

## A release

1. `npm run fetch -- --fresh`, `npm run build`, an audit round if there is time for one, `npm test`.
2. `node tools/release.mjs v0.2.0` packs the library and data, and names the file and its hash in `data/VERSION`.
3. Commit, tag, and publish the archive with the release: `gh release create v0.2.0 raw/release/exonym-v0.2.0.tar.gz`.
4. Push. GitHub Pages (`.github/workflows/pages.yml`) runs `build.sh`, which downloads the release, checks its hash, and puts the atlas at localmeridian.github.io/exonym.

Neither source keeps its old versions, so each archive carries `SNAPSHOT.json`, with the date and hash of every file it was built from.
