// Lægger svar fra indsamlingsprompten (prompts/data-collection-prompt.md) ind i data/families/ og data/sources.json.
//   npx tsx scripts/import-llm-data.ts svar.json [--replace | --merge]
//
// Svaret må være et JSON-array af familier, ét familieobjekt eller flere objekter sat efter hinanden.
// Scriptet retter de fejl, sprogmodellerne typisk laver, og skriver en rapport over alt, der blev fjernet:
// - Aktive varianter uden en listepris eller kampagne fjernes (kataloget kræver en dansk pris) sammen med deres observationer.
// - Ukendte facetter, enum-værdier og Euro NCAP-stjerner fjernes (stjernerne hentes af scripts/import-euroncap.ts).
// - battery_key "unknown" bliver "ukendt"; enheden for ja/nej-facetter bliver null.
// - Kilder, der ikke bruges, springes over; nye kilder får en note om, at de er indsamlet af en sprogmodel.
// - Id'er med ugyldige tegn (fx «81.2kwh») gøres gyldige; mærket skal passe til familiens navn, ellers advares der.
// - Familier uden varianter skrives ikke; deres noter står i rapporten.
// Findes familien allerede, springes den over. --replace overskriver den; --merge tilføjer kun nyt (varianter,
// tilbud og observationer, der ikke findes i forvejen) og rører aldrig det eksisterende. Kør `npm run validate` bagefter.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseFamilies } from './lib/parse-families';

const root = join(import.meta.dirname, '..');
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const replace = args.includes('--replace');
const merge = args.includes('--merge');
if (!file) {
  console.error('Brug: npx tsx scripts/import-llm-data.ts svar.json [--replace | --merge]');
  process.exit(1);
}

const readJson = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const writeJson = (p: string, v: unknown) => writeFileSync(join(root, p), JSON.stringify(v, null, 2) + '\n');

const facets = new Map<string, any>(readJson('data/facets.json').map((f: any) => [f.facet_id, f]));
const EVIDENCE = new Set(['factory', 'independent', 'estimate']);
const APPLIES = new Set(['exact', 'equivalent', 'model_level', 'unknown']);
const MISSING = new Set(['not_published', 'not_tested', 'not_applicable', 'source_unavailable']);
const SOURCE_KINDS = new Set(['importer_price_list', 'importer_spec', 'independent_test', 'authority', 'editorial', 'aggregator']);
const NOTE = ' Indsamlet af en sprogmodel med websøgning; ikke efterprøvet.';

// Samme familie kan forekomme flere gange (fx et svar sat ind to gange) – den sidste vinder.
const families = new Map<string, any>();
for (const f of parseFamilies(readFileSync(file, 'utf8'))) if (f?.family) families.set(f.family, f);

const sources = readJson('data/sources.json') as any[];
const haveSource = new Set(sources.map((s) => s.source_id));
const report: string[] = [];

const slug = (id: string) => String(id).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
const brandKey = (b: string) => b.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Sprogmodeller finder af og til på ekstra felter (fx «reuse_source»). Skemaet tillader dem ikke, og ét ukendt felt
// ville få hele mærket afvist ved valideringen. Felter, skemaet ikke kender, fjernes derfor her og nævnes i rapporten.
const schemaProps = readJson('data/schema/catalog.schema.json').properties;
const allowed = (k: string) => new Set(Object.keys(schemaProps[k].items.properties));
const ALLOWED = { variants: allowed('variants'), offers: allowed('offers'), observations: allowed('observations'), sources: allowed('sources') };
function stripUnknown(fam: any) {
  for (const k of Object.keys(ALLOWED) as (keyof typeof ALLOWED)[]) {
    const extra = new Set<string>();
    for (const x of fam[k] ?? []) for (const p of Object.keys(x)) if (!ALLOWED[k].has(p)) { extra.add(p); delete x[p]; }
    if (extra.size) report.push(`${fam.family}: ukendte felter fjernet fra ${k}: ${[...extra].join(', ')}`);
  }
}

for (const fam of families.values()) {
  fam.family = slug(fam.family);
  stripUnknown(fam);
  for (const v of fam.variants ?? []) {
    v.variant_id = slug(v.variant_id);
    if (!brandKey(v.brand ?? '').startsWith(fam.family.split('-')[0])) report.push(`${fam.family}: mærket «${v.brand}» på ${v.variant_id} passer ikke til familien – ret det`);
  }
  for (const o of fam.offers ?? []) { o.offer_id = slug(o.offer_id); o.variant_id = slug(o.variant_id); }
  for (const o of fam.observations ?? []) o.variant_id = slug(o.variant_id);
  if (!(fam.variants ?? []).length && !(merge && existsSync(join(root, `data/families/${fam.family}.json`)))) {
    report.push(`${fam.family}: ingen varianter – ikke skrevet`);
    for (const n of fam.notes ?? []) report.push(`  note: ${n}`);
    continue;
  }
  const path = `data/families/${fam.family}.json`;
  const existing = existsSync(join(root, path)) ? readJson(path) : null;
  if (existing && !replace && !merge) {
    report.push(`${fam.family}: findes allerede – sprunget over (brug --replace)`);
    continue;
  }
  // Kataloget kræver en listepris for hver aktiv variant; en kampagnepris alene er ikke nok.
  const priced = new Set((fam.offers ?? []).filter((o: any) => o.kind === 'list' && Number.isInteger(o.price_dkk) && o.price_dkk > 0).map((o: any) => o.variant_id));
  const variants = (fam.variants ?? []).filter((v: any) => {
    if (v.status === 'active' && !priced.has(v.variant_id)) {
      const facts = (fam.observations ?? []).filter((o: any) => o.variant_id === v.variant_id && o.value != null).map((o: any) => `${o.facet_id}=${o.value}`);
      report.push(`${fam.family}: «${v.trim}» fjernet – ingen listepris${facts.length ? ` (havde ${facts.join(', ')})` : ''}`);
      return false;
    }
    return true;
  }).map((v: any) => ({ ...v, battery_key: !v.battery_key || v.battery_key === 'unknown' ? 'ukendt' : v.battery_key }));
  const ids = new Set([...variants.map((v: any) => v.variant_id), ...(merge && existing ? existing.variants.filter((v: any) => v.status === 'active').map((v: any) => v.variant_id) : [])]);
  const offers = (fam.offers ?? []).filter((o: any) => ids.has(o.variant_id) && (o.kind !== 'campaign' || o.valid_until));
  const observations = (fam.observations ?? []).filter((o: any) => {
    if (!ids.has(o.variant_id)) return false;
    const why =
      o.facet_id === 'euroncap_stars' ? 'Euro NCAP hentes separat'
      : !facets.has(o.facet_id) ? 'ukendt facet'
      : !EVIDENCE.has(o.evidence_kind) ? `ukendt evidenstype «${o.evidence_kind}»`
      : !APPLIES.has(o.applicability) ? `ukendt applicability «${o.applicability}»`
      : o.value == null && !MISSING.has(o.missing_reason) ? 'tom værdi uden gyldig begrundelse'
      : o.value != null && o.applicability === 'unknown' ? 'værdi uden angivelse af, om den gælder varianten (applicability unknown)'
      : null;
    if (why) report.push(`${fam.family}: ${o.facet_id} for ${o.variant_id} fjernet – ${why}`);
    return !why;
  }).map((o: any) => {
    const out = { ...o, unit: facets.get(o.facet_id).unit ?? null, context: o.context ?? {} };
    // Interval: behold kun en gyldig øvre grænse (tal og større end value).
    if (out.value_max == null || typeof out.value !== 'number' || !(out.value_max > out.value)) {
      if (out.value_max != null) report.push(`${fam.family}: ugyldigt interval for ${o.facet_id} på ${o.variant_id} – øvre grænse fjernet`);
      delete out.value_max;
    }
    return out;
  });

  const used = new Set([...offers, ...observations].map((x: any) => x.source_id));
  for (const s of fam.sources ?? []) {
    if (!used.has(s.source_id) || haveSource.has(s.source_id)) continue;
    if (!SOURCE_KINDS.has(s.kind)) { report.push(`${fam.family}: kilde ${s.source_id} har ukendt type «${s.kind}» – sat til editorial`); s.kind = 'editorial'; }
    sources.push({ ...s, reuse_status: 'link_only', scope: `${s.scope ?? ''}${NOTE}`.trim() });
    haveSource.add(s.source_id);
  }
  for (const id of used) if (!haveSource.has(id)) report.push(`${fam.family}: kilden ${id} mangler i svaret`);

  if (existing && merge) {
    // Kun nyt: varianter og tilbud med nye id'er; observationer for facetter, varianten ikke har i forvejen.
    const haveV = new Set(existing.variants.map((v: any) => v.variant_id));
    const haveO = new Set(existing.offers.map((o: any) => o.offer_id));
    const haveObs = new Set(existing.observations.map((o: any) => `${o.variant_id}|${o.facet_id}`));
    const newV = variants.filter((v: any) => !haveV.has(v.variant_id));
    // Et nyt tilbud til en eksisterende variant kun, hvis varianten ikke allerede har et af samme slags (fx en kampagne ved siden af listeprisen).
    const newO = offers.filter((o: any) => !haveO.has(o.offer_id) && !existing.offers.some((x: any) => x.variant_id === o.variant_id && x.kind === o.kind));
    const newObs = observations.filter((o: any) => !haveObs.has(`${o.variant_id}|${o.facet_id}`));
    writeJson(path, { ...existing, variants: [...existing.variants, ...newV], offers: [...existing.offers, ...newO], observations: [...existing.observations, ...newObs] });
    report.push(`${fam.family}: flettet – ${newV.length} nye varianter, ${newO.length} nye priser, ${newObs.length} nye observationer`);
    for (const n of fam.notes ?? []) report.push(`  note: ${n}`);
    continue;
  }
  writeJson(path, { family: fam.family, variants, offers, observations });
  report.push(`${fam.family}: ${variants.length} varianter, ${offers.length} priser, ${observations.length} observationer skrevet`);
  for (const n of fam.notes ?? []) report.push(`  note: ${n}`);
}

sources.sort((a, b) => a.source_id.localeCompare(b.source_id));
writeJson('data/sources.json', sources);
console.log(report.join('\n'));
