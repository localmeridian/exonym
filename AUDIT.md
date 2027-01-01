# Running an audit

An audit makes the names more correct, a batch at a time. It can be done by a person, or by an AI told: *"Run an audit round, following AUDIT.md."* Each round starts where the last one stopped.

## A round

```sh
npm run fetch                                       # if raw/ is empty; add -- --fresh for newer sources
npm run build                                       # also writes raw/chosen.ndjson, which the audit reads
npm run audit -- status                             # what has been looked into, and what is open
npm run --silent audit -- next --n=60 > raw/batch.ndjson
```

A name that is also the title of the place's Wikipedia article in that language counts as settled, and is never asked about. (That holds nearly always. In Persian, a run of towns near Burgos had one another's articles.) Each line of the batch is one doubt about the rest: a place, a language, the name we have (`was`), and why it is in doubt (`kind`).

| kind | the doubt |
|---|---|
| `item` | the Wikidata item we took the names from is never called what the place is called, or a big place has none: every one of its names may be wrong |
| `differ` | Wikidata and GeoNames give names that don't sound alike, and there is no article to settle it |
| `twin` | two places near each other have the same name in this language, but not at home: one of them is probably wrong |
| `wordy` | more words than the name has at home or in English: perhaps "district of …" |
| `alone` | sounds like none of the names this place has elsewhere: an old name, a mistake, or a true exonym |
| `local` | no name in the script people write there |
| `missing` | a sizeable place with no name for readers of another script |

`--kind=twin,differ`, `--lang=ja,ko` and `--cc=IN` narrow the batch to what you know, or can look up well.

For each line, find out what the place is called in that language, and write an answer with the same `id`, `lang`, `kind` and `was`, one JSON object to a line:

```json
{"id":214481,"place":"Kananga","lang":"hi","kind":"differ","was":"म्वेने-डितू","verdict":"change","name":"कनांगा","evidence":"The label is Mwene-Ditu's, another city; GeoNames and hi.wikipedia have कनांगा"}
```

- `keep`: the name is right.
- `change`: it is wrong or missing, and `name` is right.
- `remove`: it is wrong, and no name in that language could be found. Readers will see the local name.
- `unsure`: could not be settled. It won't be asked again until the name changes.

For `item`, `was` is the Wikidata item and there is no `lang`. Look at the item: if it is something else (a district, a university, the metropolitan area), answer `change` with the right one, `"item":"Q10389"`. Then `npm run fetch` gets that item's names before you rebuild. These are worth doing first.

Then record, rebuild, test, and look at what changed:

```sh
npm run audit -- record raw/answers.ndjson --by="who looked"
npm run build && npm test
git diff data/
```

Answers go into `data/audit/ledger.ndjson`, and changes into `data/corrections.json`, which every build obeys. Commit both. A replaced name still finds its place, as another spelling of it would. Where it is the name of another place (Pinrang was 平壤, Pyongyang), list it under `not` beside the correction, and nothing finds the place by it.

## What counts as evidence

Say what you relied on, so that the next person can check it. In order of weight:

1. Usage by the place itself or a public body: a city's own website, road signs, a national mapping agency or names authority.
2. The title of the article in that language's Wikipedia, or an encyclopedia or atlas in that language.
3. Newspapers and broadcasters that write in that language.

One of the first kind is enough, or two independent ones of the others. For a mistake that is plain on its face (another city's name, "district of" left in front), say what it is.

**Do not make names up.** Spelling a name out in another script by rule gives something that looks right and that nobody writes. If no one can be shown to use it, the answer is `unsure`, or `remove` if what we have is wrong. An AI's memory of a name is a lead, not evidence.

**The press, in Arabic.** The Arabic Wikipedia titles many cities by a name of another age: أسبالطو for Split, عنتاب for Gaziantep, كاندية for Heraklion. Where the Arabic press writes another name today, that one is shown, but only with a page to cite: open the page, find the name on it, and give its address and the day you read it as the evidence. A dead link, or a page that spells it another way, is no evidence. The older name still finds the place. This holds for Arabic; ask before doing the same in another language.

**An official addition, in German.** What stands in brackets after a name is as a rule an encyclopedia's way of telling its pages apart, and is taken off. In Germany, Austria and Switzerland it is often part of the name: Halle (Saale) and Halle (Westf.), Frankfurt (Oder), Lahr/Schwarzwald, Biel/Bienne. It is kept where the German label and the title of the German article both have it, letter for letter, and then in every language that writes the name as German does. Where only the article has it (Langenfeld (Rheinland), but also Baden (Niederösterreich), which is nobody's name for Baden), it is not: an official list would settle each, and such lists are for measuring, not for copying.

**Names, not claims.** Where a place's name is itself disputed, record what speakers of that language usually write today. An audit doesn't change which places are shown without a country; open an issue for that.

## When a mistake is not one of a kind

If the same fault turns up three times, fix the rule rather than the names: type words and clean-up are in [`tools/choose.mjs`](tools/choose.mjs), languages by country and region in [`tools/local.mjs`](tools/local.mjs), and the matching of GeoNames to Wikidata in [`tools/sources.mjs`](tools/sources.mjs). The first round's gain came mostly from this: one rule about "sous-district de" corrected 6,000 names.

**Before you build**, see what a changed rule does. `node --max-old-space-size=8192 tools/try.mjs --some=12` runs the rules as last committed and as they are now over every label and title, and prints a dozen of the names that change in each language, in about a minute. Read them: a rule that takes "Province" off the end can also take "North" off Khartoum North, and leave a Georgian name in the genitive.

**A region's name on a town** is a common slip: Cherry Hill had the Chinese name of New Jersey. `node tools/overlord.mjs` lists the places that carry the name of the state, province or country around them, and sound nothing like it. A few are right, because the town was once called that.

**A spot check** asks somebody who hasn't read our sources. `node tools/spotcheck.mjs 60` takes places at random (or in one country, `--country TH`; or around a point, `--near 9.75,99.95`), finds the Wikipedia article about each by where it is and what it is called, and prints the languages that have a name there and none here. Start with places you know: neighbours alike in size should be known in much the same languages. Three islands off Thailand that weren't led to 24,000 places joined to an empty entry while the one everybody writes about lay beside it. Romanian villages that weren't known in Chinese, though the communes around them were, led to 12,000 more. Where the English Wikipedia has nothing, the one in the place's own language is asked. Names that differ are listed too. Wikipedia lets a stranger look up about ten places a minute, so sixty take ten minutes; what it answered is kept in `raw/spots.json`, and `--kept` checks all of them again at once after a rebuild. For others, try another `--seed`.

**A measurement** compares the names with lists kept by national naming bodies, and gives a score with its margin, beside GeoNames' and Wikidata's own. [docs/ACCURACY.md](docs/ACCURACY.md) has the results and the commands. Look for faults in one half of the places and keep the other for the score. The names on those lists are not ours to copy.

**A place that was renamed** goes on being called by its old name in languages whose encyclopedia nobody has touched since: Sheptytskyi was Chervonohrad until 2024, and stayed so in Catalan, Croatian and Japanese. Write the old name once under `renamed`, in the local spelling or the usual Latin one. No language shows it any more, however it spells it, and it goes on finding the place. Wikidata often gives the day a name ended (official name, P1448, with an end time, P582). Leave out names a language has of its own, such as Bombay in French, and places where both names are in use.

**A town and the ancient city under it.** GeoNames' links to Wikipedia often lead from a town to the ruins it stands on: Souk Ahras to Thagaste, İznik to Nicaea. Where another entry close by bears the town's own name, that one is taken; the ancient names go under `former`, so that they still find the place. To look for more: local names that sound like nothing else the place is called, and entries more than some 20 km from their place.

**Names made up by a program.** In 2026 one upload gave some 7,000 places on GeoNames the same 29 languages in the same order. Where Wikidata had a name it is that one, so the upload agrees with Wikidata almost perfectly; where Wikidata had none, a program wrote something: Hard Bargain, in the Bahamas, became صفقة صعبة, "a difficult deal". GeoNames numbers its names in the order they came, so a batch can be told by its numbers: `MADE_UP` in [`tools/sources.mjs`](tools/sources.mjs) leaves this one out, all but the languages of the country itself. To judge another batch, look only at the names Wikidata doesn't have.

**The name of another town in the same country.** Enköping was called Mellerud in Chinese, and Peer had the name of the next village in Japanese: somebody's list slipped by a row. `node --max-old-space-size=8192 tools/shared.mjs` lists the names that two places share where one of them sounds nothing like it. Read them one by one, because a third are right: an earlier name, a second one, a Latin name that three towns had.

**Names read letter by letter.** A program gave some 2,300 towns in English-speaking countries a Bulgarian name that is the English one letter for letter: Лакехилс for Lakehills, Кервиле for Kerrville. Tamil, Gujarati, Urdu and others have a few. `spelt` in [`tools/strangers.mjs`](tools/strangers.mjs) drops those that cannot be right and keeps the ones where letters and sounds agree, like Брандон. To look for more, see what a language makes of a town in "-dale" or "-borough". Russian had some 530 more, all from GeoNames alone: Стагекоач for Stagecoach, Валлак for Wallace. [`tools/namesake.mjs`](tools/namesake.mjs) drops a name when it matches the English letter for letter and the English has something that is never read as written (`misread`), unless Ukrainian or another sister language, from a different source, says the same. It also drops Bulgarian names entered as Russian, such as Бевърли Хилс.

**Pinyin read as English.** The *x* of Xi'an is an *sh* and the *q* of Qingdao a *ch*, but a program that reads them as English made "Yuksi" of Yuxi in Telugu and Tamil, and "Kinghams" of Qinghe in Thai. [`tools/byletter.mjs`](tools/byletter.mjs) drops such names, and Japanese or Turkish ones read with a silent *e* (Date in Hokkaido was "डेट" in Marathi, a date in the diary). It leaves alone what people really write: Telugu, Hindi, Tamil and Bengali do have a *k* in Qing, and Kannada a *ks* in Xi'an. Count the articles of a language's own Wikipedia that use a spelling before calling it wrong.

**A town joined to something that is no town.** Mitsushima in Japan had the name of a prisoner-of-war camp, Xuguang in China that of a chemical company, and Chhatarpur in Delhi was a metro station in six languages. `node tools/notowns.mjs` lists the towns whose Wikidata entry is a river, a palace or a station (half a minute). Islands and beaches are mostly right. Give the others the town's own entry under `item`, or `"none"`. The build finds the town by itself when the entry is a district, a mandal or a constituency and the town's own stands within three kilometres.

**One name in a handful of languages, unlike all the rest.** A village in Turkey was called Lily Collins in three languages, and Bragança had the name of its cathedral parish in twelve. `node tools/minority.mjs` lists such names in two seconds. Many are right (Nyslott for Savonlinna, Prome for Pyay), so read them; remove what belongs to a parish, a commune since dissolved, or nobody.

**A German town linked to an association of municipalities.** Its own name then reads "Amt Itzstedt" or "Verbandsgemeinde Hamm". Give it the municipality's entry under `item`.

**A town with its district's people.** Lerik had 87,000, Tonypandy the 62,545 of its valley, and San Lorenzo those of a namesake. `node tools/crowds.mjs` sets GeoNames beside Wikidata and lists what is far apart. Neither is always right, so judge each; the town's own figure goes under `pop`, or 0 where nobody has one.

**A region under a local or an English name.** GeoNames called Kaohsiung "Takao" and Lunda Norte "Luanda Norte", and Danish and Malay had some 800 regions each under their English labels ("Kémo Prefecture"). Names go under `regions` in data/corrections.json, by GeoNames code (`TW.02`, or `PS` for a country); the English one is what the region is called wherever a language has none.

**A region with another region's name.** In Thai the Eritrean region of Anseba was called Michigan, and in Gujarati Santiago was Minsk: somebody had filled in a list a row out of step. `node tools/misplaced.mjs` lists the names that don't sound like the region (15 seconds). Many are right, because they are a translation or a name of its own, so read them. The right name goes under `regions`, or null where none is recorded. `node tools/sisters.mjs` is quicker and says whose name it is: it lists the regions that one language calls what a sister language calls another region of the same country. Eighteen of Sweden's counties were mixed up that way in Mazanderani, each spelt just as in Persian, so that the right names only had to be put back.

**A consonant nobody else has.** In Thai, Bumba in Congo was called Bamberg and Relizane in Algeria "Reliance"; in Tamil, Ordu was "Board"; in Sinhala, Şırnak was "Simak", with the *rn* read as an *m*. A person or a program had misread the Latin name on its way into another script. `node tools/consonants.mjs` compares the consonants of each name with those of all the other names of the place, and lists the names that have one nobody else has. `--regions` does the same for regions. Many are right: Badajoz has an old Arabic name, and Hebrew still has the German one of Choszczno, Arnswalde. Others only carry a word for "city" or "province". Those that read as another place altogether are the ones to remove. After them the tool lists the names that lack a consonant all others have. Those are cut short as often as misread: a whole list of Romanian towns had lost its endings in Persian, so that Moreni was "More". When many such names come from one country and one language, look at the rest of that list too. Grouped by first letter, the Urdu names of French towns showed two programs at work: one had spelled out everything from Saint to Y, the other everything that begins with La, where La Baffe became "La Baffi".

**North for West.** In Sinhala, West Covina and West Fargo were called North Covina and North Fargo. `node --max-old-space-size=6144 tools/compass.mjs` learns from the data how each language says north, south, upper and so on, and lists the names that say another point than the place's own does; `--left` adds the names that leave the point out, as when West Springfield is only Springfield in Hebrew. Read them: a place may simply be called something else.

**Letters from the next alphabet.** Among the Russian names of French villages stood Сен-Жан-ла-Потрі, which is Ukrainian, and an Arabic name may be typed on a Persian keyboard. To find more, count the letters of all names in one language and look at the rarest. If it is the same letter in another form, it goes in `KEYS` in [`tools/choose.mjs`](tools/choose.mjs) and is mended; a letter the language never uses goes in `NEVER`, and the name is dropped.

**A town listed twice, under two names.** GeoNames often has an Italian commune and the village it is named after on the same spot, as Paderno del Grappa and Paderno. Name the one to drop under `twin`; its people and its name pass to the other.

**A name copied to every namesake.** A Turkish name belongs to one village in Dobruja, and fourteen villages called Fântânele had it. Look for one odd name shared by places of the same name far apart; the rule is `NOT_THERE` in [`tools/choose.mjs`](tools/choose.mjs). Populations are copied in the same way: the same figure on two places of one name is usually right for only one of them.

**Simplified letters in a Traditional name.** Santa Pau was 圣保 and Agerola 阿杰羅拉 among readers of Traditional Chinese. Six letters, 圣 宁 丰 杰 庄 云, are printed in Taiwan and Hong Kong too, though seldom, so nothing took them for simplified ones, and the converter leaves them standing inside some names. `hant` in [`tools/choose.mjs`](tools/choose.mjs) turns them, except in names from Taiwan, Hong Kong, Macau and Japan, which write 庄 themselves. A label marked for Taiwan is not always Taiwan's: Malé was 馬利, which is Mali, and Banjul 斑竹, a bamboo.

**A town joined to an empty entry.** Wikidata has many entries that a program made from GeoNames, with the town's name and nothing else, beside the one every encyclopedia writes about: Schlanders, Jesolo and Mdina were joined to the empty ones. Look for an entry of the same name close by with many more articles than the place's own has, and then for one whose name is a little longer: Endingen am Kaiserstuhl for Endingen.

**Names no longer used** find a place and are never shown. If Wikidata has an entry of its own for the city that used to stand there (Constantinople, Edo), name it under `former`, and run `npm run fetch`: it brings that city's name in every language. For the rest, write down the ones you know as leads, a line for each city, and let `node tools/former.mjs leads.txt --write` check them:

```
Saint Petersburg, Russia | ru Петроград,Ленинград | ja ペトログラード
```

It asks the Wikipedia in each language where the name leads. Only a name that leads to the city, or to the one that stood there, is kept, under `once`, and only if the search does not find it yet. It also lists the names that lead somewhere else, which is how to find entries for `former`. The other names are dropped: a memory is a lead, not evidence.

If a place is joined to the wrong Wikidata item, all its names will be off. Name the right one under `item` in `data/corrections.json`, run `npm run fetch` and rebuild. The build warns when an item named there wasn't fetched. A population that can't be the place's own goes under `pop`, with `"is": 0` for not known. The places most worth a look are large ones with no entry, or one hardly any Wikipedia writes about; `node tools/large.mjs` lists them with the entries around each.

And fix it at the source when you can: Wikidata and GeoNames both take corrections from anyone, and the next snapshot then no longer needs ours.

**A former name nearly like the present one.** Recording that Xiangyang was Xiangfan once took away every name the city had, and all the tests passed. After adding to `renamed`, compare how many names each place has with what it had before.
