# Exonym

**What do people call the place where they live? What does everyone else call it?**

Exonym is a list of 226,000 of the world's towns and cities, in 231 languages, that a web page can search and read by itself. It is a folder of static files and a small JavaScript library: no server, no API key, no dependencies. Someone reading in Japanese or Thai sees places in Japanese or Thai, and where their language has no name for a place, they see the name its own people use, in letters they can read.

[![New Orleans in the atlas, with lines running out to what a dozen other languages call it](docs/atlas.jpg)](https://localmeridian.github.io/exonym/)

The picture is the **atlas**, a globe where every place is written the way its own people write it. Choose one, and what everyone else calls it grows out of it, a word at a time, the most spoken languages first, or only the languages you choose. Each name says how it was made: by the sound (Нью-Йорк), by the meaning (*New* York → *Nueva* York), or as another name altogether (Wien, Vindobona).

## Use it

Download `exonym-….tar.gz` from [the latest release](https://github.com/localmeridian/exonym/releases/latest), and put its `exonym/` folder with your site's static files. Then:

```js
import { open } from '/exonym/lib/exonym.js';
const x = await open({ base: '/exonym/data/', lang: 'ja' });

// Find a place, however it is typed
const [london] = await x.search('ろんどん');
london.name;                            // 'ロンドン'
london.full;                            // 'イギリス・イングランド・ロンドン'
london.id;                              // 2643743, its GeoNames id: keep this, not the name

// Name a point
const { place, near } = await x.at(64.4, -15.6);
place.name; near;                       // 'ヘプン', true: near Höfn, not in it

// The same place for another reader, from its id alone
const same = await x.byId(2643743);
(await same.in('fr')).full;             // 'Londres, Angleterre, Royaume-Uni'
place.local;                            // 'Höfn': what it is called there
```

`lang` takes any language tag, or a list of them; left out, it is the page's language and then the browser's. For suggestions as someone types, give `search` an `onEarly` for the big places at once, and a `signal` to abort it at the next letter. If you replace the data while someone has the page open, their next request fails with `err.code === 'stale'`: reload the page. The rest is described at the top of each function in [`lib/exonym.js`](lib/exonym.js).

For a reader facing a script they can't read, `say(name, language)` in [`lib/say.js`](lib/say.js) gives roughly how it sounds: ミュンヘン is *Myunhen*. It says nothing where it would have to guess, as in Arabic and Hebrew, which mostly leave their vowels out.

There is nothing to install and nothing to build, and it runs in any browser from 2021 on. If you want to keep to a version, [`tools/get-data.mjs`](tools/get-data.mjs) shows how to fetch a release and check its hash.

## What it does

**Finds a place however it is typed.** Accents, case, punctuation and spaces don't matter, and neither does the language of the page:

| typed | finds | |
|---|---|---|
| `lodz`, `LÓDŹ`, `łódź` | Łódź | accents left out, or put in |
| `muenchen`, `aarhus` | München, Aarhus | letters written out |
| `saopaulo`, `st louis`, `xian` | São Paulo, St. Louis, Xi'an | run together, shortened |
| `nueva york`, `parigi`, `伦敦`, `الرباط` | New York, Paris, London, Rabat | any language, on any page |
| `とうきょう`, `ﾄｳｷｮｳ`, `東京` | Tokyo | any way of writing it |
| `서우` | Seoul | half a syllable typed |
| `saigon`, `leningrad` | Ho Chi Minh City, Saint Petersburg | names no longer used: found, never shown |
| `paris, texas`, `rome, ga`, `tokyo japan` | Paris, Rome, Tokyo | narrowed by region or country |
| `munchen allemagne`, `法国巴黎`, `London, Kanada` | Munich, Paris, London in Ontario | the country as any language names it, on any page |
| `reykjavk`, `cincinatti` | Reykjavík, Cincinnati | a slip of the finger, in a big place's name; small places really called that come first |

About 250 such cases, in 15 scripts, are [checked at every change](test/search.test.mjs). In a [random sample](tools/recall.mjs) of 2,700 names from every language, typed without their accents on an English page, 97 in 100 were in the first eight answers. The rest were villages that share a name with bigger places, which a region or country sorts out.

**Names a point**, down to towns of 500 people: `Höfn, Iceland`, `near El Calafate, Argentina`.

**Loads little.** The world is 54 MB (gzipped), and a visitor reads a sliver of it:

| | gzipped |
|---|---|
| the library | 16 KB |
| opening it, in one language | 65–135 KB |
| naming a point | about 40 KB more |
| the first search | 255–400 KB more |
| each search after that | 0–40 KB more; once, up to 62 KB for the names of countries in other languages |

**Keeps to itself.** Your visitor's search and whereabouts are never sent anywhere. All your own server could tell is which piece of the map or the alphabet was read.

## How it chooses a name

1. The reader's language, if it has a name for the place: Londres, ロンドン, Лондон.
2. If not, the first of the place's local names in a script they read. A Chinese reader sees a small Japanese town in its own characters, and a Bulgarian sees a Ukrainian village in Cyrillic.
3. If there is none, its form in Latin letters.

Local names come from every language official or native to a place, equally. Where one must come first, it is the most widely spoken there. A name that is missing is left missing: we don't make one up by spelling it out in another script.

**On disputed places**, Exonym is about names, and says nothing about whose a place is. The atlas draws coastlines and no borders. Labels in disputed areas give the region and leave the country out, as the large map services do for readers elsewhere. The short list of these is in [`data/corrections.json`](data/corrections.json), with reasons, and your site can do otherwise. Country names are the reader's browser's own (Unicode CLDR).

## Getting it right

The names come from GeoNames and Wikidata, chosen by rules, and both have mistakes in them. So Exonym keeps a list of its own doubts: names where the two sources disagree, two towns sharing one name in a language, a name that sounds like no other. It ranks them by how many people would meet them. An **audit** takes the top of that list, looks each one up, and records what it found and on what evidence. Later rounds carry on from there, and corrections survive every rebuild.

An audit is work that a person or an AI can do, an hour here and there: [AUDIT.md](AUDIT.md) is written for either. If you only want to fix the name of your own town, [open an issue](https://github.com/localmeridian/exonym/issues), or better, correct it in [Wikidata](https://www.wikidata.org/) or [GeoNames](https://www.geonames.org/), where everyone gains by it.

How well does that work? In December 2026 we drew 300 names at random from those that differ from the local spelling: 264 were right, 35 were a poor spelling or said a word too much, and one was wrong. Against the lists of national naming bodies, Exonym agrees more often than GeoNames or Wikidata do. Persian and Urdu are the weakest we know of: about one name in forty there is broken. The judges were AI models, and some languages have no list to compare with. The figures, the method and what it doesn't show are in [docs/ACCURACY.md](docs/ACCURACY.md).

## Other projects

- [i18n-cities](https://github.com/marcmarine/i18n-cities) also runs in the browser with translated names. It has eight European languages, each in one file for the whole world.
- [geodata-kit](https://github.com/greta-devhub/geodata-kit) is broader (subdivisions, airports, postal codes) and made mainly for servers.
- [browser-geocoder-geonames](https://github.com/AshKyd/browser-geocoder-geonames) searches and names points in the browser from one 3.6 MB file, in one language.
- [Nominatim](https://nominatim.org/), [Pelias](https://pelias.io/) and [Photon](https://photon.komoot.io/) find streets and addresses too, and need a server.

Exonym is for when you want towns, in the reader's own language, without a server.

## Build it yourself

You need Node 22 or later.

```sh
npm ci
npm run fetch    # GeoNames and Wikidata, about 1 GB; the first time can take an hour, for their rate limits
npm run build    # about a minute
npm test
./build.sh       # the atlas, in dist/exonym/
```

[docs/DESIGN.md](docs/DESIGN.md) says why it is made this way, and [docs/FORMAT.md](docs/FORMAT.md) describes the files, for reading them from another language.

## Licence and credit

The code is [MIT](LICENSE). The data is [CC BY 4.0](LICENSE-DATA.md), so please give credit where your visitors can find it:

> Place names from [GeoNames](https://www.geonames.org/) (CC BY 4.0) and [Wikidata](https://www.wikidata.org/), by way of [Exonym](https://github.com/localmeridian/exonym).

Made for [The Star Above You](https://localmeridian.net/star), which needed to tell people where they were.
