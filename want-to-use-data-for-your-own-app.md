# Want to use the data for your own app?

Elbil-guiden collects data about the electric cars sold in Denmark: prices, range, charging, dimensions, seats, towing, Euro NCAP and more. Every value is linked to the source it came from. You are welcome to use the data in your own app, site, analysis or research.

This page explains how to download the data, how it is structured, and what to watch out for when you use it.

**If you use the data, you must credit this repository.** See [Credit and license](#credit-and-license).

---

## Contents

1. [Credit and license](#credit-and-license)
2. [Get the data](#get-the-data)
3. [How the data is structured](#how-the-data-is-structured)
4. [The tables in detail](#the-tables-in-detail)
5. [Rules you need to know](#rules-you-need-to-know)
6. [Examples](#examples)
7. [Quality and limits](#quality-and-limits)
8. [Content owned by others](#content-owned-by-others)
9. [Report an error or add data](#report-an-error-or-add-data)

---

## Credit and license

The repository, data included, is released under the [MIT License](LICENSE) © 2026 Sten Hougaard.

When you use the data:

1. **Credit the repository where your users can see it**, for example in your app's footer, about page or the description of your dataset:

   > Data: [Elbil-guiden](https://github.com/netsi1964/ev-guide) by Sten Hougaard

2. **Include the copyright and license notice** if you redistribute the data or a copy of it. The MIT License requires this.
3. **Do not present the data as official, complete or guaranteed.** It is collected from public sources, partly by language models, and it can be wrong or out of date (see [Quality and limits](#quality-and-limits)).

---

## Get the data

There are three ways to get the data. Most apps only need the first.

### 1. The complete catalog as one file (recommended)

The catalog is published with the web app on GitHub Pages and rebuilt on every change:

| File | Contents |
|---|---|
| https://netsi1964.github.io/ev-guide/data/catalog.json | The full catalog: variants, prices, observations, facets, sources, images, videos and brands |
| https://netsi1964.github.io/ev-guide/data/version.json | Only the catalog version, date and counts. Use it to check for updates cheaply |
| https://netsi1964.github.io/ev-guide/data/catalog.schema.json | JSON Schema for `catalog.json` |
| https://netsi1964.github.io/ev-guide/data/facets.json, `sources.json`, `brands.json`, `images.json`, `videos.json` | The individual tables, if you only need one of them |

The files can be fetched straight from a browser: GitHub Pages allows cross-origin requests. `catalog.json` is about 3 MB uncompressed and much smaller with gzip.

**Do not hit the URL on every page view.** Download the file when it changes and cache it:

```js
const BASE = 'https://netsi1964.github.io/ev-guide/data/';
const { catalog_version } = await (await fetch(BASE + 'version.json')).json();
if (catalog_version !== localStorage.getItem('ev-catalog-version')) {
  const catalog = await (await fetch(BASE + 'catalog.json')).json();
  // save catalog and catalog_version …
}
```

`catalog_version` is a hash of the content, so it changes exactly when the data changes.

### 2. The source files in the repository

The editable source is in [`data/`](data/). Every model family has its own file, which gives small, readable diffs:

```
data/
  families/<family>.json   variants, offers and observations for one model family (e.g. kia-ev3.json)
  facets.json              definitions of every property (unit, label, thresholds …)
  sources.json             every source (URL, publisher, kind, date checked)
  brands.json              brand → country and owner
  images.json              photos (links to Wikimedia Commons with license and author)
  videos.json              selected YouTube videos per model
  coverage.json            notes on coverage and known gaps
  schema/catalog.schema.json
```

A single file can be fetched raw, for example:
`https://raw.githubusercontent.com/netsi1964/ev-guide/main/data/families/kia-ev3.json`

Use the git history if you want to follow how prices and values change over time.

### 3. Build the catalog yourself

```bash
git clone https://github.com/netsi1964/ev-guide.git
cd ev-guide
npm install
npm run catalog        # validates data/ and writes src/generated/catalog.json
```

`npm run catalog` fails on invalid data, so the file you get is always valid against the schema.

---

## How the data is structured

The catalog is a set of flat tables that refer to each other by id, like a small relational database:

```
                 ┌──────────────┐
                 │   brands     │  brand → country, owner
                 └──────▲───────┘
                        │ brand
┌──────────┐     ┌──────┴───────┐     ┌──────────────┐
│  offers  │────▶│   variants   │◀────│ observations │
│ (prices) │     │ (one trim)   │     │ (one value)  │
└────┬─────┘     └──────┬───────┘     └──┬────────┬──┘
     │ source_id        │ model_key      │        │ facet_id
     ▼                  ▼                ▼        ▼
┌──────────┐     ┌──────────────┐  ┌──────────┐ ┌────────┐
│ sources  │     │ images,      │  │ sources  │ │ facets │
└──────────┘     │ videos       │  └──────────┘ └────────┘
                 └──────────────┘
```

- A **variant** is one buyable version of a car: a brand, model, battery and trim, for example "Kia EV3 58 kWh Air".
- An **offer** is a price for a variant: a list price or a time-limited campaign.
- An **observation** is one value for one property of one variant, for example "WLTP range = 436 km". It records where the value came from, how it was measured and whether it applies to exactly this variant.
- A **facet** defines a property: its id, unit and Danish label.
- A **source** is the document or page a price or value came from.

There is **no** wide "spec sheet" row per car. If you want one, pivot the observations yourself (see [Examples](#examples)). The narrow format makes it possible to keep several values for the same property, for example the manufacturer's range next to an independent winter test.

### Top level of `catalog.json`

```json
{
  "catalog_version": "4c7eb33…",
  "generated_at": "2026-12-02T15:50:00Z",
  "demo": false,
  "variants": [ … ],
  "offers": [ … ],
  "observations": [ … ],
  "facets": [ … ],
  "sources": [ … ],
  "images": [ … ],
  "videos": [ … ],
  "brands": [ … ],
  "inspirations": [ … ],
  "coverage": { … }
}
```

`demo` is `true` only for the fictional test catalog. Never use a catalog where `demo` is `true`.

---

## The tables in detail

Texts in the data (labels, notes and conditions) are in Danish. Ids and enum values are in English.

### `variants`

```json
{
  "variant_id": "alfa-romeo-junior-elettrica-54-kwh-core",
  "market": "DK",
  "brand": "Alfa Romeo",
  "model": "Junior Elettrica",
  "generation": "Nuværende",
  "model_year": 2024,
  "trim": "54 kWh Core 156 hk",
  "battery_key": "51kwh-netto",
  "drivetrain": "fwd",
  "order_status": "orderable",
  "predecessor_id": null,
  "status": "active"
}
```

| Field | Meaning |
|---|---|
| `variant_id` | Stable id. **It is never reused or changed**, so you can store it as a foreign key in your app. |
| `market` | Always `DK` today. |
| `brand`, `model`, `trim` | Display names. `trim` usually contains battery size and horsepower ("hk" = hp). |
| `generation` | Free text, e.g. `Nuværende` ("current"). |
| `model_year` | Integer, or `null` if unknown. |
| `battery_key` | Groups variants with the same battery, e.g. `77kwh-netto`. `ukendt` means unknown. |
| `drivetrain` | `fwd`, `rwd`, `awd` or `unknown`. |
| `order_status` | `orderable`, `sold_out`, `announced`, `discontinued` or `unknown`. |
| `predecessor_id` | The variant this one replaces, if any. |
| `status` | `active` or `discontinued`. Discontinued variants are kept, never deleted. |

### `offers` (prices)

```json
{
  "offer_id": "alfa-romeo-junior-elettrica-54-kwh-core-bilmo",
  "variant_id": "alfa-romeo-junior-elettrica-54-kwh-core",
  "kind": "list",
  "price_dkk": 224990,
  "delivery_dkk": 0,
  "conditions": "Vejledende «pris fra», inkl. levering …",
  "option_ids": [],
  "valid_from": null,
  "valid_until": null,
  "source_id": "src-bilmo-alfa-romeo-junior-elettrica",
  "checked_at": "2026-12-01T12:00:00Z"
}
```

| Field | Meaning |
|---|---|
| `kind` | `list` (list price), `campaign` (time-limited offer) or `campaign_financing` (offer that requires financing). |
| `price_dkk` | Cash price in Danish kroner as published by the source. Danish car prices normally include VAT and registration tax. |
| `delivery_dkk` | Delivery cost. `null` means unknown; `0` means included. |
| `conditions` | Danish free text with the terms. Show it next to campaign prices. |
| `valid_from`, `valid_until` | ISO dates. Campaigns always have `valid_until`. |
| `source_id` | The source of the price. Its `kind` tells you whether the price is official (see [Prices](#prices-official-or-not)). |

Every active variant has at least one `list` offer.

### `observations` (values)

```json
{
  "variant_id": "bmw-i5-edrive40-81-2kwh",
  "facet_id": "range_wltp_km",
  "value": 523,
  "value_max": 625,
  "unit": "km",
  "evidence_kind": "factory",
  "source_id": "src-bmw-i5-spec",
  "checked_at": "2026-12-01T08:26:00Z",
  "tested_at": null,
  "context": { "method": "WLTP", "note": "Interval for i5 Sedan afhængigt af udstyr og dæk." },
  "applicability": "model_level",
  "missing_reason": null
}
```

| Field | Meaning |
|---|---|
| `value` | Number, boolean or string depending on the facet type. `null` means the value is known to be missing (see `missing_reason`). |
| `value_max` | Optional. If present, the value is an **interval** from `value` to `value_max` (e.g. WLTP 523–625 km depending on wheels). |
| `unit` | Same as the facet's unit. |
| `evidence_kind` | `factory` (from the importer or manufacturer), `independent` (measured in an independent test), `estimate` (calculated or carried over). |
| `applicability` | Whether the value applies to exactly this variant. See [Applicability](#applicability-does-the-value-apply-to-this-variant). |
| `context` | Test conditions and notes. Free-form keys; the most common are `note`, `method`, `tested_variant` (the variant a test was actually run on), `soc` (state of charge) and, for Euro NCAP, `rating_year` and `euroncap_id`. |
| `tested_at` | Date of the test, for independent measurements. |
| `missing_reason` | Only when `value` is `null`: `not_published`, `not_tested`, `not_applicable` or `source_unavailable`. |

A variant can have **several observations for the same facet**, for example the factory WLTP range and an independent test. Keep them apart; do not average them.

### `facets` (properties)

```json
{
  "facet_id": "range_winter_km",
  "type": "number",
  "unit": "km",
  "group": "Forbrug og rækkevidde",
  "label_da": "Vinterrækkevidde",
  "definition_da": "Rækkevidde ved lav temperatur og motorvejsfart …",
  "practical_da": "Viser hvor langt bilen kan køre en kold dag …",
  "comparability_rules": "Sammenlignes kun mellem observationer med samme test og temperatur …",
  "filterable": true,
  "prominent": true,
  "direction": "higher",
  "thresholds": { "min": 200, "best": 450, "rationale": "…" }
}
```

`direction` says whether a higher or lower value is better. `thresholds` is the guide's own opinion of what is good enough and best; you can ignore it.

The current facets:

| `facet_id` | Danish label | Unit | Type |
|---|---|---|---|
| `range_wltp_km` | Rækkevidde (WLTP) | km | number |
| `range_winter_km` | Vinterrækkevidde | km | number |
| `consumption_mixed` | Forbrug (blandet) | kWh/100 km | number |
| `consumption_highway` | Forbrug (motorvej) | kWh/100 km | number |
| `consumption_winter` | Forbrug (vinter) | kWh/100 km | number |
| `usable_kwh` | Brugbar batterikapacitet | kWh | number |
| `dc_peak_kw` | Maksimal DC-effekt | kW | number |
| `dc_10_80_min` | Hurtigladning 10–80 % | min | number |
| `ac_kw` | AC-ladeeffekt | kW | number |
| `seats` | Sædepladser | stk. (count) | number |
| `isofix_count` | ISOFIX-pladser | stk. | number |
| `rear_legroom_mm` | Benplads bagi | mm | number |
| `trunk_l` | Bagagerum | l | number |
| `trunk_seats_down_l` | Bagagerum (sæder lagt ned) | l | number |
| `tow_braked_kg` | Anhængervægt (med bremser) | kg | number |
| `tow_hitch_available` | Trækkrog fås | – | boolean |
| `length_mm` | Længde | mm | number |
| `width_mm` | Bredde (uden spejle) | mm | number |
| `width_mirrors_mm` | Bredde (med spejle) | mm | number |
| `height_mm` | Højde | mm | number |
| `wheelbase_mm` | Akselafstand | mm | number |
| `ground_clearance_mm` | Frihøjde | mm | number |
| `kerb_weight_kg` | Egenvægt | kg | number |
| `turning_radius_m` | Venderadius | m | number |
| `turning_circle_m` | Vendediameter | m | number |
| `euroncap_stars` | Euro NCAP-stjerner | stk. | number |
| `battery_chemistry` | Batterikemi | – | enum |
| `tax_half_year_dkk` | Ejerafgift pr. halvår | kr. (DKK) | number |

New facets may be added. Read `facets.json` instead of hard-coding the list.

### `sources`

```json
{
  "source_id": "src-adac-evitara-test",
  "url": "https://www.adac.de/…/suzuki-e-vitara-test/",
  "publisher": "ADAC",
  "kind": "independent_test",
  "reuse_status": "link_only",
  "verified_on": "2026-12-02",
  "scope": "ADAC-test 29.05.2026 af Suzuki e Vitara …"
}
```

| Field | Meaning |
|---|---|
| `kind` | `importer_price_list`, `importer_spec`, `independent_test`, `authority`, `editorial` or `aggregator` (a price portal such as bilmo.dk). |
| `reuse_status` | `link_only` means the guide only links to the document and stores the facts, not the document itself. |
| `verified_on` | Date the source was last checked. |
| `scope` | Danish summary of what the source contains. |

### `brands`

```json
{ "brand": "Alfa Romeo", "country": "Italien", "owner": "Stellantis", "owner_country": "Nederlandene" }
```

The brand's home country and owner, both in Danish. Useful for filters such as "no Chinese brands".

### `images` and `videos`

These are linked to a **model**, not a variant, through `model_key`: brand and model in lower case, accents removed, everything else turned into hyphens.

```js
const modelKey = (v) =>
  `${v.brand} ${v.model}`.normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// { brand: 'Škoda', model: 'Elroq' } → 'skoda-elroq'
```

```json
{
  "image_id": "img-alfa-romeo-junior-elettrica-front",
  "model_key": "alfa-romeo-junior-elettrica",
  "remote_url": "https://thumb.wikimedia.org/…/960px-2024_Alfa_Romeo_Junior_1.jpg",
  "view": "front",
  "rights": "CC0",
  "attribution": "Calreyn88",
  "source_url": "https://commons.wikimedia.org/wiki/File:2024_Alfa_Romeo_Junior_1.jpg",
  "license_url": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
  "alt_da": "Alfa Romeo Junior Elettrica set forfra",
  "illustrative": true
}
```

```json
{ "model_key": "alfa-romeo-junior-elettrica", "video_id": "QwABrLLSybM", "title": "Alfa Romeo Junior Review - SHOCKINGLY GOOD?", "channel": "Shane Assad", "kind": "review", "lang": null, "checked_on": "2026-12-02" }
```

`illustrative: true` means the photo shows the model, not necessarily the exact variant. The colour, wheels and equipment may differ. `video_id` is a YouTube id: `https://www.youtube.com/watch?v=<video_id>`.

---

## Rules you need to know

These are the rules the guide itself follows. Your app will give wrong answers if it ignores them.

### Applicability: does the value apply to this variant?

| `applicability` | Meaning | Use it to confirm a requirement? |
|---|---|---|
| `exact` | Documented for exactly this variant | Yes |
| `equivalent` | Documented for a technically identical variant | Yes |
| `model_level` | Documented for the model in general (e.g. "up to 7 seats") | Only if you say so to the user |
| `unknown` | Not clear which variant the value is for | No |

If a user filters on "at least 500 km range", a `model_level` value of 520 km does **not** prove that this variant can do it.

### Unknown is never a yes

No observation, or `value: null`, means "unknown". Never treat an unknown value as passing a filter. Show it as unknown, or let the user choose to include unknown values.

### Intervals

If `value_max` is present, the true value is somewhere between `value` and `value_max`. When you check a requirement, be conservative: use the low end for "higher is better" facets (range) and the high end for "lower is better" facets (consumption, charging time).

### Several observations for one facet

Pick deliberately. The guide prefers, in this order:

1. `exact` or `equivalent` over `model_level`
2. `independent` over `factory` for real-world facets such as winter range and highway consumption
3. the newest `checked_at`

### Prices: official or not

A price is **official** when its source's `kind` is `importer_price_list`, `importer_spec` or `authority`. Prices from `aggregator` sources (e.g. bilmo.dk) are used only when the importer's own price is missing. The guide labels them "Uofficiel pris" ("unofficial price"). Please do the same.

To find the current price of a variant:

1. Take its offers. Prefer official ones; use the others only if there are no official ones.
2. Keep `list` offers, and campaigns where `valid_from ≤ today ≤ valid_until`. Skip `campaign_financing` unless the user wants financing.
3. Pick the lowest `price_dkk`.
4. Add `delivery_dkk` if it is not `null`. If it is `null`, tell the user the delivery cost is unknown.

---

## Examples

### JavaScript: one row per variant with price and a few values

```js
const catalog = await (await fetch('https://netsi1964.github.io/ev-guide/data/catalog.json')).json();
const today = new Date().toISOString().slice(0, 10);
const OFFICIAL = new Set(['importer_price_list', 'importer_spec', 'authority']);
const sourceKind = new Map(catalog.sources.map((s) => [s.source_id, s.kind]));

function price(variantId) {
  const all = catalog.offers.filter((o) => o.variant_id === variantId);
  const official = all.filter((o) => OFFICIAL.has(sourceKind.get(o.source_id)));
  const pool = (official.length ? official : all).filter(
    (o) => o.kind === 'list' || (o.kind === 'campaign' && o.valid_until >= today && (!o.valid_from || o.valid_from <= today)),
  );
  const best = pool.sort((a, b) => a.price_dkk - b.price_dkk)[0];
  if (!best) return null;
  return { dkk: best.price_dkk + (best.delivery_dkk ?? 0), official: OFFICIAL.has(sourceKind.get(best.source_id)) };
}

// Only values that apply to the variant itself. Takes the low end of an interval.
function value(variantId, facetId) {
  const obs = catalog.observations.filter(
    (o) => o.variant_id === variantId && o.facet_id === facetId && o.value !== null && ['exact', 'equivalent'].includes(o.applicability),
  );
  obs.sort((a, b) => (b.evidence_kind === 'independent') - (a.evidence_kind === 'independent') || b.checked_at.localeCompare(a.checked_at));
  return obs[0]?.value ?? null; // null = unknown
}

const rows = catalog.variants
  .filter((v) => v.status === 'active')
  .map((v) => ({
    name: `${v.brand} ${v.model} ${v.trim}`,
    price: price(v.variant_id),
    range_wltp_km: value(v.variant_id, 'range_wltp_km'),
    trunk_l: value(v.variant_id, 'trunk_l'),
  }));
console.table(rows.slice(0, 10));
```

### Python: cars with at least 7 documented seats

```python
import json, urllib.request

url = "https://netsi1964.github.io/ev-guide/data/catalog.json"
catalog = json.load(urllib.request.urlopen(url))
variants = {v["variant_id"]: v for v in catalog["variants"] if v["status"] == "active"}

seven = {
    o["variant_id"]
    for o in catalog["observations"]
    if o["facet_id"] == "seats"
    and o["value"] is not None
    and o["value"] >= 7
    and o["applicability"] in ("exact", "equivalent")
}
for vid in sorted(seven & variants.keys()):
    v = variants[vid]
    print(v["brand"], v["model"], v["trim"])
```

### Show the source next to a value

Every price and value has a `source_id`. Show the source, at least on hover or in a detail view. It lets your users check the figure themselves, and it is what makes the data trustworthy.

```js
const source = catalog.sources.find((s) => s.source_id === obs.source_id);
// <a href={source.url}>{source.publisher}</a>, checked {source.verified_on}
```

---

## Quality and limits

- **Denmark only.** Prices, taxes and the range of models are for the Danish market.
- **Partly collected by language models.** Much of the data is gathered by AI agents that read importers' price lists and spec sheets on the web. A second model then checks the result, and the catalog is validated against strict rules. Values are not verified by a person. Sources collected this way say so in `scope` ("Indsamlet af en sprogmodel …").
- **Can be out of date.** Look at `checked_at` and `verified_on`. Prices change often; campaigns expire.
- **Not complete.** Some brands, models and values are missing. `coverage.json` lists known gaps, and the app's page "Dækning og kilder" shows how well each brand is covered.
- **No guarantee.** The data is provided as is, without any warranty, as stated in the MIT License. Tell your users to check prices and specifications with the dealer before they buy.

---

## Content owned by others

The MIT License covers the data collected in this repository. Some referenced content belongs to others:

- **Photos** are hosted on Wikimedia Commons under their own free licenses. If you show a photo, credit the author (`attribution`) and the license (`rights`, `license_url`) as the license requires.
- **Videos** belong to their YouTube creators. Link to them or embed them with YouTube's player; do not download them.
- **Source documents** (price lists, spec sheets, tests) belong to their publishers. The catalog only stores facts from them and links to them.

---

## Report an error or add data

Found a wrong value or a missing car? [Open an issue](https://github.com/netsi1964/ev-guide/issues) with a link to the source, or send a pull request that changes the relevant file in `data/families/`. See [`data/README.md`](data/README.md) for the rules (in Danish). `npm run validate` checks your change.

If you build something with the data, I would like to hear about it.
