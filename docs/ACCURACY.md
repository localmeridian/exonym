# How accurate it is

Measured in December 2026, for release 0.1.10, and again for Persian and Urdu in 0.1.11. Much has been corrected since, and in 0.1.16 some 57,000 machine-made names were taken out. The scores against the lists were then taken again on the same places and hardly moved: Polish 99.1%, French 93.1%, Spanish 87.1%, Slovenian 71.5%; 0.1.17 has the same. The tables below are the first ones; the judges and the random sample have not been repeated. Everything here can be run again; the commands are at the end.

## In short

- **Of 300 names drawn at random, one was wrong.** They were drawn from the 1.7 million that are spelt differently from the local name. 264 (88%) were right, 35 were a poor spelling or said a word too much, and one was another town's name. From a sample of this size, the share that is plainly wrong is somewhere between 0.1% and 1.9%.
- **Against lists kept by national naming bodies**, the names agree 99% of the time in Polish, 93% in French, 86% in Spanish and 72% in Slovenian. Most of the rest is a difference of usage and not a mistake: in Slovenian the list keeps old names that few people still write.
- **Where Exonym, GeoNames and Wikidata all have a name, Exonym agrees with the lists more often**: 91%, against 87% and 85%. It also has a name more often than either.
- **Two judges who weren't told whose name was whose** found 3 of 322 of ours wrong, both of them, in the places where the sources and the lists disagree. For Wikidata it was 22 of 269, for GeoNames 5 of 224, and for the lists themselves 28 of 336.

The judges were AI models, and that matters: see [What this doesn't show](#what-this-doesnt-show).

## Against the lists

The scores use five lists made by national bodies, as far as we can tell without GeoNames or Wikidata. A sixth, the Estonian one, only served to find leads. A place in a list was matched to ours by where it is and what it is called there. Then every place was put in one of two halves by a hash of its number. Faults were looked for in the first half only. The second half was scored once, after those faults were fixed, and these are its figures.

"Agrees" means one of our names for the place is one the list accepts, not counting capitals and accents. The range is what chance allows, 95 times in 100.

| List | Language | Names | Exonym agrees | GeoNames | Wikidata | Exonym has a name | GeoNames | Wikidata |
|---|---|--:|--:|--:|--:|--:|--:|--:|
| Poland | Polish | 338 | **99.1%** (97.4–99.7) | 93.3% | 95.4% | 99% | 70% | 84% |
| France | French | 145 | **93.1%** (87.8–96.2) | 92.9% | 91.1% | 100% | 97% | 86% |
| Spain | Spanish | 86 | 86.0% (77.2–91.8) | 81.5% | 86.1% | 100% | 94% | 84% |
| Slovenia | Slovenian | 227 | 71.5% (65.1–77.1) | 70.7% | 68.6% | 94% | 44% | 74% |
| Slovenia | Croatian | 122 | 91.5% (85.0–95.3) | 86.6% | 87.9% | 96% | 67% | 81% |
| Slovenia | Spanish | 140 | 88.4% (82.0–92.7) | 86.8% | 81.7% | 99% | 81% | 82% |
| Slovenia | French | 128 | 88.3% (81.6–92.8) | 88.7% | 82.1% | 100% | 90% | 88% |
| Slovenia | Hungarian | 123 | 87.6% (80.6–92.3) | 87.7% | 85.0% | 98% | 66% | 81% |
| Slovenia | German | 147 | 86.1% (79.5–90.8) | 80.7% | 74.2% | 98% | 92% | 82% |
| Slovenia | English | 104 | 85.6% (77.6–91.1) | 85.0% | 72.7% | 100% | 96% | 95% |
| Slovenia | Italian | 127 | 81.7% (74.1–87.5) | 85.1% | 77.6% | 99% | 80% | 84% |
| Taiwan | Traditional Chinese | 14,078 | 26.2% (25.4–27.0) | 16.2% | 20.3% | 85% | 36% | 54% |

"Agrees" is counted among the places each source has a name for, so a source that only names famous places has the easier test. On the 1,089 names that all three have, Chinese aside, Exonym agrees with 91.1% (89.3–92.6), GeoNames with 87.0% (84.8–88.8) and Wikidata with 85.4% (83.2–87.4). Exonym and GeoNames can hold several names for a place and Wikidata's label is only one. Counting the first name alone, it is 86.9%, 82.7% and 84.8%: ahead still, but of Wikidata by no more than chance could explain.

By the size of the place, Chinese aside:

| People | Names | Exonym | GeoNames | Wikidata |
|---|--:|--:|--:|--:|
| over a million | 477 | 87.6% | 85.7% | 83.8% |
| 100,000 to a million | 630 | 88.6% | 88.4% | 85.3% |
| 10,000 to 100,000 | 409 | 90.5% | 85.6% | 84.4% |
| fewer, or not known | 171 | 79.6% | 77.8% | 66.7% |

### Why Chinese is so low

Foreign names are written in Chinese by sound, and there are many characters for each sound. Taiwan's list has conventions of its own, and other writers often choose differently for a small town. So this row measures convention more than correctness. In a hundred of these places drawn at random, one of the two judges called one of our 87 names wrong and the other none, and both put about two thirds of the list's own names down as accepted but not the usual ones. For places of over a million people, where usage has settled, we agree with the list 66% of the time.

## What the judges said

The other test looks at the disagreements. Of the places in the second half where Exonym, GeoNames or Wikidata differed from a list, 322 went to two judges, with a hundred of the Chinese ones. Each saw a place, a language and the names in random order, with no word of where any came from. The judges couldn't see each other's answers. They gave the same verdict on 87% of names, and agreed on which were wrong for 99%.

| Chinese aside | Names | In use today | Wrong, say both |
|---|--:|--:|--:|
| Exonym | 322 | 98% | 3 (0.9%) |
| GeoNames | 224 | 94–95% | 5 (2.2%) |
| Wikidata | 269 | 89–90% | 22 (8.2%) |
| The lists | 336 | 66–68% | 28 (8.3%) |

| Traditional Chinese | Names | In use today | Wrong, say both |
|---|--:|--:|--:|
| Exonym | 87 | 99–100% | 0 |
| GeoNames | 39 | 56% | 17 (44%) |
| Wikidata | 51 | 84–86% | 7 (14%) |
| Taiwan | 100 | 97–99% | 1 |

"In use today" adds what is usual and what is accepted; the two figures are the two judges'. These are the hard cases, not a fair sample of all names. Some of the lists' wrong names are how we read them, such as a French list that prints capitals without their accents. GeoNames' and Wikidata's in Chinese are mostly simplified letters where traditional ones were asked for.

## The random sample

Exonym holds 5,152,511 names. 3,458,169 are spelt just as the place spells its own, and were not judged. From the other 1,694,342 we drew 300, each with the same chance, and hid 40 wrong ones among them: a neighbouring town's name in place of the right one. A third judge caught all 40.

| | Of 300 |
|---|--:|
| Right | 264: 88.0% (83.8–91.2) |
| A poor spelling, or a word too many | 35: 11.7% |
| Wrong | 1: 0.3% (0.1–1.9) |

Most of the 35 are spelt out letter by letter and not by their sound, in another script: Redding, in Tamil, reads "Retting". Persian and Urdu had the most of them, so they were looked at next.

## Persian and Urdu, a closer look

For 0.1.11 we went through the names in these two languages that sound unlike anything else the place is called: 2,831 of about 165,000, with 300 that seemed fine mixed in. Four AI readers judged them. About a quarter turned out to be faulty, for a few reasons:

- **Another town's name.** Around Valencia and Burgos, a list had slipped by a row: Dos Aguas had the Persian name of El Palmar, and its own stood at Domeño. Most could be put back.
- **Our own clean-up.** A rule that takes away "city" had made Eskişehir, in Urdu, "Eski", and Eslamshahr "Islam".
- **Words that say what a place is**, such as "district" and "municipality".
- **Broken spellings**, with letters lost or swapped.

A name was only replaced by one that is recorded: in Wikidata, as a title in that Wikipedia, or for another place of the same name. Where there was none, the faulty name was taken out, and the place is shown by its local name.

Then 400 names in each language were drawn at random from all that were left, except where the language is a local one, with 25 wrong ones hidden among each. Two fresh judges caught all 50.

| | Persian, of 400 | Urdu, of 400 |
|---|--:|--:|
| Right | 351: 87.8% (84.2–90.6) | 337: 84.2% (80.4–87.5) |
| A poor spelling | 34: 8.5% | 53: 13.2% |
| A word too many | 3: 0.8% | 2: 0.5% |
| Broken: letters lost or swapped | 12: 3.0% (1.7–5.2) | 8: 2.0% (1.0–3.9) |
| Another place's name | 0 (0–1.0) | 0 (0–1.0) |

So roughly one name in forty is still broken in these languages, some 4,000 in all. In the sample, 14 of the 20 are the titles of articles in the Persian or Urdu Wikipedia, so that is what a reader finds there too. A poor spelling reads the name by the rules of another language: a French town with its silent letters sounded, a Spanish j said as in English. We left those alone, because a better one would have to be made up.

The faults found in this sample were put right after it was scored. So were 35 more, among the names of places with over 100,000 people.

## What we fixed

Measuring found faults that no rule had caught.

- **Traditional Chinese.** Names made from simplified ones had wrong letters in them: 巴拉瓜裏 for 巴拉瓜里. A converter made for sentences reads a name as words. On 53,402 names of Taiwan's, 93% came out right before, and 99% now. This was fixed before the score. That check used the letters of the list's names from both halves, but no name of ours.
- **Towns filed under something in them.** Oświęcim had the names of the concentration camp, Cluny those of its abbey, and a number of towns those of a railway station. The judges found the first, in the second half. The build now takes the town's own entry when there is one, and some thirty more were put right by hand.
- **Single names**, among them the one from the random sample.

The last two were fixed after the scores were taken. **The scores above are from before**, so they were not raised by looking at the answers. The second half has now been used, and the next measurement needs a new one.

## What this doesn't show

- **The judges are AI models**, working mostly from what they know, with a few look-ups. They may share blind spots with each other and with the text that Wikipedia is made of. Nobody who speaks these languages has checked their verdicts. They are likely to miss a wrong name that looks plausible.
- **The lists favour famous places.** Villages are only tested by the random sample, and by the Chinese list.
- **Ten languages** have a large enough list. We have none for Arabic, Russian, Hindi or Japanese, for instance; for those there is only the random sample, with a few names each.
- **Names spelt as they are locally were not judged.** For most languages in the same alphabet that is right, but a true exonym that we don't know would be missed there.
- **The Persian and Urdu figures have no "before"** to set beside them: nobody drew such a sample from 0.1.10.
- **Local names, positions and populations** come from GeoNames and Wikidata, and were not measured.

## The lists

They were used for measuring. No name was copied from any of them.

| List | Made by | Terms |
|---|---|---|
| [Foreign place names](https://data.gov.tw/dataset/15211) | National Academy for Educational Research, Taiwan | Open Government Data License, version 1 |
| [Countries, territories and cities of the world](https://cnig.gouv.fr/IMG/pdf/7__liste_pays_territoires_et_villes_du_monde.pdf) | Commission nationale de toponymie, France | The site is under the Licence Ouverte 2.0 |
| [Polish geographical names of the world](https://www.gov.pl/web/ksng-en/list-of-polish-geographical-names-of-the-world) | Commission on Standardization of Geographical Names, Poland | The document is under copyright |
| [Exonyms in Spanish](https://www.ign.es/resources/acercaDe/libDigPub/exonyms_in_spanish.pdf) | Instituto Geográfico Nacional, Spain | No terms for reuse found |
| [Slovenian exonyms](https://giam.zrc-sazu.si/en/zbirka/geographical-names) | Anton Melik Geographical Institute, Slovenia | No terms for reuse found |
| [Exonyms by language](https://arhiiv.eki.ee/knab/ex/index2.htm) | Institute of the Estonian Language | Free with credit |

The Estonian pages cover the most languages, but their own introduction says they are unedited and not very reliable. We used them to find things to look at, and left them out of the scores.

## Do it again

Put each list in its folder under `raw/official/`, as the top of [`tools/lists.mjs`](../tools/lists.mjs) says; `tools/xls.py` reads the Slovenian file, and `pdftotext -layout` the three PDFs. Then, after a build:

```sh
node tools/official.mjs --half a --rivals            # look for faults here
node tools/official.mjs --show pl --kind differ      # one by one
node tools/official.mjs --half b --rivals --sheet    # the score, and a blind sheet for judges
node tools/verdicts.mjs sheet judge1.ndjson judge2.ndjson
node tools/sample.mjs 300 --planted 40 --seed 2      # another random sample
node tools/verdicts.mjs sample judge.ndjson
```

Change the word that is hashed in `halfOf` first. That deals the places into two new halves.
