// Lægger svar fra indsamlingsprompten (prompts/data-collection-prompt.md) ind i data/families/ og data/sources.json.
//   npx tsx scripts/import-llm-data.ts svar.json [--replace]
//
// Svaret må være et JSON-array af familier, ét familieobjekt eller flere objekter sat efter hinanden.
// Scriptet retter de fejl, sprogmodellerne typisk laver, og skriver en rapport over alt, der blev fjernet:
// - Aktive varianter uden en listepris eller kampagne fjernes (kataloget kræver en dansk pris) sammen med deres observationer.
// - Ukendte facetter, enum-værdier og Euro NCAP-stjerner fjernes (stjernerne hentes af scripts/import-euroncap.ts).
// - battery_key "unknown" bliver "ukendt"; enheden for ja/nej-facetter bliver null.
// - Kilder, der ikke bruges, springes over; nye kilder får en note om, at de er indsamlet af en sprogmodel.
// - Id'er med ugyldige tegn (fx «81.2kwh») gøres gyldige; mærket skal passe til familiens navn, ellers advares der.
// - Familier uden varianter skrives ikke; deres noter står i rapporten.
// Findes familien allerede, springes den over, medmindre --replace er givet. Kør `npm run validate` bagefter.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));
const replace = args.includes('--replace');
if (!file) {
  console.error('Brug: npx tsx scripts/import-llm-data.ts svar.json [--replace]');
  process.exit(1);
}

/** JSON-array, ét objekt, {families: [...]} eller flere objekter i træk (som når svar kopieres sammen). */
export function parseFamilies(text: string): any[] {
  const t = text.replace(/```(json)?/g, '').trim();
  try {
    const v = JSON.parse(t);
    return Array.isArray(v) ? v : Array.isArray(v.families) ? v.families : [v];
  } catch {
    const out: any[] = [];
    let depth = 0, start = -1, inStr = false, esc = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === '{') { if (depth++ === 0) start = i; }
      else if (ch === '}' && --depth === 0) out.push(JSON.parse(t.slice(start, i + 1)));
    }
    return out.flatMap((v) => (Array.isArray(v.families) ? v.families : [v]));
  }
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

for (const fam of families.values()) {
  fam.family = slug(fam.family);
  for (const v of fam.variants ?? []) {
    v.variant_id = slug(v.variant_id);
    if (!brandKey(v.brand ?? '').startsWith(fam.family.split('-')[0])) report.push(`${fam.family}: mærket «${v.brand}» på ${v.variant_id} passer ikke til familien – ret det`);
  }
  for (const o of fam.offers ?? []) { o.offer_id = slug(o.offer_id); o.variant_id = slug(o.variant_id); }
  for (const o of fam.observations ?? []) o.variant_id = slug(o.variant_id);
  if (!(fam.variants ?? []).length) {
    report.push(`${fam.family}: ingen varianter – ikke skrevet`);
    for (const n of fam.notes ?? []) report.push(`  note: ${n}`);
    continue;
  }
  const path = `data/families/${fam.family}.json`;
  if (existsSync(join(root, path)) && !replace) {
    report.push(`${fam.family}: findes allerede – sprunget over (brug --replace)`);
    continue;
  }
  const priced = new Set((fam.offers ?? []).filter((o: any) => Number.isInteger(o.price_dkk) && o.price_dkk > 0).map((o: any) => o.variant_id));
  const variants = (fam.variants ?? []).filter((v: any) => {
    if (v.status === 'active' && !priced.has(v.variant_id)) {
      const facts = (fam.observations ?? []).filter((o: any) => o.variant_id === v.variant_id && o.value != null).map((o: any) => `${o.facet_id}=${o.value}`);
      report.push(`${fam.family}: «${v.trim}» fjernet – ingen pris${facts.length ? ` (havde ${facts.join(', ')})` : ''}`);
      return false;
    }
    return true;
  }).map((v: any) => ({ ...v, battery_key: !v.battery_key || v.battery_key === 'unknown' ? 'ukendt' : v.battery_key }));
  const ids = new Set(variants.map((v: any) => v.variant_id));
  const offers = (fam.offers ?? []).filter((o: any) => ids.has(o.variant_id) && (o.kind !== 'campaign' || o.valid_until));
  const observations = (fam.observations ?? []).filter((o: any) => {
    if (!ids.has(o.variant_id)) return false;
    const why =
      o.facet_id === 'euroncap_stars' ? 'Euro NCAP hentes separat'
      : !facets.has(o.facet_id) ? 'ukendt facet'
      : !EVIDENCE.has(o.evidence_kind) ? `ukendt evidenstype «${o.evidence_kind}»`
      : !APPLIES.has(o.applicability) ? `ukendt applicability «${o.applicability}»`
      : o.value == null && !MISSING.has(o.missing_reason) ? 'tom værdi uden gyldig begrundelse'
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

  writeJson(path, { family: fam.family, variants, offers, observations });
  report.push(`${fam.family}: ${variants.length} varianter, ${offers.length} priser, ${observations.length} observationer skrevet`);
  for (const n of fam.notes ?? []) report.push(`  note: ${n}`);
}

sources.sort((a, b) => a.source_id.localeCompare(b.source_id));
writeJson('data/sources.json', sources);
console.log(report.join('\n'));
