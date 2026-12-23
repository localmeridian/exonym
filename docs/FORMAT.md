# The files

Everything the library reads, for anyone who wants to read it from another language. All files are JSON in UTF-8. `format` in the manifest is 1; it will change if this does.

**One line through every place.** The places are put in order along a [Hilbert curve](https://en.wikipedia.org/wiki/Hilbert_curve) over the map (by `lat`/`lon`, 65,536 steps each way), so that neighbours in the list are neighbours on the ground. A place's position in that list is its **row**. Rows change from build to build, so never keep one: keep the GeoNames id. Every layer is a sorted list, cut into pieces of about equal weight, and the manifest says where the cuts are.

A list marked **Δ** holds differences: the first value, then each value less the one before.

Every file but the manifest has `v`, the build it belongs to. If it isn't the manifest's `build`, the data was replaced between the two requests: start again.

### `manifest.json`

| | |
|---|---|
| `format`, `version`, `build` | 1, the date of the data, and the build |
| `names`, `tongues` | how many names those have between them, and in how many languages, in `all/` |
| `places`, `credit`, `sources` | how many places; whom to credit; when each source was downloaded |
| `tiles.row` Δ | the first row of each tile |
| `tiles.box` | each tile's bounds, in tenths of a degree: south, west, north, east, four numbers a tile |
| `ids` Δ | the first id in each `ids/` file |
| `find` | where each `find/` file begins, as the shortest beginning that tells it from the one before |
| `langs` | the languages, each with how many places it has a name for |
| `all` Δ | the first row in each `all/` file |

### `tiles/N.json`: the places

Columns, one entry for each place, in row order.

| | |
|---|---|
| `id` | GeoNames id |
| `la`, `lo` Δ | latitude and longitude, in thousandths of a degree |
| `p` | population, to three figures |
| `r` | region, a position in `regions.json` |
| `z` | time zone, a position in `zones` of `regions.json` |
| `n` | names, one line for each place; on it, parted by a bar, up to four local names (the main one first) and a form in Latin letters last. Where the main name is in Latin letters and so is the last, there is no other. |

### `core.json`: the big places

Capitals, regional seats and every place over 100,000 people, in the same columns, with `row` Δ, `k` (a digit for each: 2 a capital, 1 a regional seat, 0 neither) and `h` (two digits for each: its heft, below).

### `regions.json`

`zones` is the list of time zones. `regions.c` has two letters for each region, its ISO 3166 country code, in **small letters where no country should be shown**. `regions.n` has its names, a line each, as in a tile. `regions.s` has the postal letters of American, Canadian and Australian ones, by position: `MO`, `NS`, `QLD`. `regions.o` has, by position, what a region was called before or is called in GeoNames alone: Boucle du Mouhoun for Bankui. Don't show it; it is there so that the name still finds the region.

### `ids/N.json`: from id to row

`i` Δ, the ids in order, and `r`, the row of each.

### `find/N.json`: search

Every key a place can be found by, in order (by UTF-16 code unit): `k`, one to a line; `r`, its row; `h`, its heft; `g`, its region; and `o`, a digit: 0 for a name used there or in English, 1 for one in another language, 2 for one no longer used, 3 for an alias somebody noted (big places only).

A key is a name folded by `fold` in [`lib/text.js`](../lib/text.js): no case, accents or punctuation, and a good deal more. **Fold queries with the same rules**, or port them exactly; `test/text.test.mjs` has cases to check a port with. `keysOf` adds a second key where letters can be written out (muenchen).

Heft, from 0 to 99, is how likely a place is to be the one meant: 7 log₁₀(population) + 17 log₁₀(1 + Wikipedias and other wikis with an article), and 6 more for a capital.

### `lang/<tag>/`: names in one language

Only names that differ from what the reader would see anyway (see `fallback` in `lib/text.js`).

- `core.json`: `r` Δ and `n`, the rows and names of the big places; `regions` with `i` Δ and `n`, those of regions; `names` Δ, the first row in each file that follows.
- `names-N.json`: `r` Δ and `n`, for the other places.

A variety of another language, as `pt-PT` is of `pt`, has only a `core.json`, with that language's tag in `of` and the names, of big places and small, that are not the same in both. Read the other language, and lay these over it.

### `all/N.json`: everything a place is called

`local` has a line for each place: the languages of its local names, in the order the tile has them. `names` has for each place a list of families; a family is a list of spellings, `["Copenhague", "fr es"]`, each with the languages that use it. Families are grouped by sound, not by origin.

A spelling may have a third part, how it was made: `~` another name, `#` the same Chinese characters read another way, `=` translated whole, `?` not clear, or the words that were translated, as `New>Nueva`, with `+` in front where the rest goes by the sound. Without it, the name goes by the sound. `allNames()` and `lands()` give it as the third element, `''` when there is none.

`all/lands.json` has the same for countries and territories, in `lands`.

### `lands/Latn.json`: what every language calls the countries

For a search that says `munchen allemagne` on an English page. One file for each alphabet, listed under `lands` in the manifest. `n` has for each country code its names in that alphabet, folded and with `|` between them.
