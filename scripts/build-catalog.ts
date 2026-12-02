// Bygger src/generated/catalog.json fra data/ og validerer kilder, ids, enheder og billedrettigheder (PRD-FEAT-007).
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { modelKey } from '../src/lib/catalog';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import type { Catalog } from '../src/lib/types.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const defaultDataDir = join(root, 'data');
const checkOnly = process.argv.includes('--check');
/** Fri licenser der må vises med kreditering (PRD-FEAT-006). */
const FREE_LICENSE = /^(CC BY(-SA)? [0-9.]+|CC0( 1\.0)?|Public domain)$/;

export function load(dataDir = defaultDataDir): Omit<Catalog, 'catalog_version' | 'generated_at' | 'demo'> {
  const read = <T,>(f: string): T => JSON.parse(readFileSync(join(dataDir, f), 'utf8')) as T;
  const families = readdirSync(join(dataDir, 'families')).filter((f) => f.endsWith('.json')).sort();
  const merged = { variants: [] as any[], offers: [] as any[], observations: [] as any[] };
  for (const f of families) {
    const fam = read<any>(`families/${f}`);
    merged.variants.push(...fam.variants);
    merged.offers.push(...fam.offers);
    merged.observations.push(...fam.observations);
  }
  const sortBy = <T,>(a: T[], k: (x: T) => string) => a.sort((x, y) => k(x).localeCompare(k(y)));
  sortBy(merged.variants, (v) => v.variant_id);
  sortBy(merged.offers, (o) => o.offer_id);
  sortBy(merged.observations, (o) => `${o.variant_id}|${o.facet_id}|${o.evidence_kind}|${o.source_id}`);
  return {
    ...merged,
    facets: read('facets.json'),
    sources: read('sources.json'),
    images: read('images.json'),
    inspirations: read('inspirations.json'),
    coverage: read('coverage.json'),
    videos: existsSync(join(dataDir, 'videos.json')) ? read('videos.json') : [],
    brands: existsSync(join(dataDir, 'brands.json')) ? read<any>('brands.json').brands : [],
  } as any;
}

export function validate(c: any, checkAssets = true): string[] {
  const errors: string[] = [];
  const ajv = new Ajv({ allErrors: true, strict: false });
  const schema = JSON.parse(readFileSync(join(defaultDataDir, 'schema', 'catalog.schema.json'), 'utf8'));
  const ok = ajv.validate(schema, c);
  if (!ok) for (const e of ajv.errors ?? []) errors.push(`Skema: ${e.instancePath} ${e.message}`);

  const dup = (label: string, ids: string[]) => {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`Dublet ${label}: ${id}`);
      seen.add(id);
    }
  };
  dup('variant_id', c.variants.map((v: any) => v.variant_id));
  dup('offer_id', c.offers.map((o: any) => o.offer_id));
  dup('source_id', c.sources.map((s: any) => s.source_id));
  dup('facet_id', c.facets.map((f: any) => f.facet_id));
  dup('image_id', c.images.map((i: any) => i.image_id));

  const variants = new Set(c.variants.map((v: any) => v.variant_id));
  const sources = new Map<string, any>(c.sources.map((s: any) => [s.source_id, s]));
  const facets = new Map<string, any>(c.facets.map((f: any) => [f.facet_id, f]));

  for (const v of c.variants) if (v.predecessor_id && !variants.has(v.predecessor_id)) errors.push(`Ukendt predecessor ${v.predecessor_id} på ${v.variant_id}`);
  for (const o of c.offers) {
    if (!variants.has(o.variant_id)) errors.push(`Tilbud ${o.offer_id}: ukendt variant`);
    if (!sources.has(o.source_id)) errors.push(`Tilbud ${o.offer_id}: ukendt kilde ${o.source_id}`);
    if (o.kind !== 'list' && !o.valid_until) errors.push(`Kampagne ${o.offer_id} mangler valid_until`);
    if (o.valid_from && o.valid_until && o.valid_from > o.valid_until) errors.push(`Tilbud ${o.offer_id}: valid_from efter valid_until`);
  }
  for (const v of c.variants) {
    if (v.status === 'active' && !c.offers.some((o: any) => o.variant_id === v.variant_id && o.kind === 'list'))
      errors.push(`Aktiv variant ${v.variant_id} mangler listepris`);
  }
  for (const ob of c.observations) {
    const key = `${ob.variant_id}/${ob.facet_id}`;
    if (!variants.has(ob.variant_id)) errors.push(`Observation ${key}: ukendt variant`);
    const f = facets.get(ob.facet_id);
    if (!f) errors.push(`Observation ${key}: ukendt facet`);
    else {
      if (ob.unit !== f.unit) errors.push(`Observation ${key}: enhed ${ob.unit} ≠ facet ${f.unit}`);
      if (ob.value !== null) {
        const t = typeof ob.value;
        if (f.type === 'number' && t !== 'number') errors.push(`Observation ${key}: forventede tal`);
        if (f.type === 'boolean' && t !== 'boolean') errors.push(`Observation ${key}: forventede boolean`);
      }
      if (ob.value_max != null && (f.type !== 'number' || typeof ob.value !== 'number' || !(ob.value_max > ob.value)))
        errors.push(`Observation ${key}: value_max kræver en talværdi, og den skal være større end value`);
    }
    if (!sources.has(ob.source_id)) errors.push(`Observation ${key}: ukendt kilde ${ob.source_id}`);
    if (ob.value === null && !ob.missing_reason) errors.push(`Observation ${key}: manglende værdi kræver missing_reason`);
    if (ob.value !== null && ob.applicability === 'unknown') errors.push(`Observation ${key}: værdi med applicability unknown`);
    const s = sources.get(ob.source_id);
    if (s && ob.evidence_kind === 'demo' && s.kind !== 'demo') errors.push(`Observation ${key}: demo-evidens kræver demo-kilde`);
  }
  for (const f of c.facets) if (f.thresholds && f.thresholds.min === f.thresholds.best) errors.push(`Facet ${f.facet_id}: min = best`);
  const modelKeys = new Set(c.variants.map((v: any) => modelKey(v)));
  const primary = new Set<string>();
  for (const img of c.images) {
    if (!sources.has(img.source_id)) errors.push(`Billede ${img.image_id}: ukendt kilde`);
    if (!img.variant_id && !img.model_key) errors.push(`Billede ${img.image_id}: variant_id eller model_key kræves`);
    if (img.variant_id && !variants.has(img.variant_id)) errors.push(`Billede ${img.image_id}: ukendt variant`);
    if (img.model_key && !modelKeys.has(img.model_key)) errors.push(`Billede ${img.image_id}: ukendt model_key ${img.model_key}`);
    if (!FREE_LICENSE.test(img.rights) && sources.get(img.source_id)?.reuse_status !== 'own_measurement') errors.push(`Billede ${img.image_id}: licens «${img.rights}» er ikke en godkendt fri licens`);
    if (!img.asset_path && !img.remote_url) errors.push(`Billede ${img.image_id}: asset_path eller remote_url kræves`);
    if (checkAssets && img.asset_path && !existsSync(join(root, 'public', img.asset_path))) errors.push(`Billede ${img.image_id}: filen public${img.asset_path} findes ikke`);
    const key = `${img.variant_id ?? img.model_key}|${img.view}`;
    if (primary.has(key)) errors.push(`Billede ${img.image_id}: mere end ét ${img.view}-foto for ${key}`);
    primary.add(key);
  }
  for (const i of c.inspirations) for (const cr of i.criteria) if (cr.facet_id !== 'price_dkk' && !facets.has(cr.facet_id)) errors.push(`Inspiration ${i.inspiration_id}: ukendt facet ${cr.facet_id}`);
  return errors;
}

function main() {
  const base = load();
  const errors = validate(base);
  if (errors.length) {
    console.error(`Validering fejlede (${errors.length}):\n- ${errors.join('\n- ')}`);
    process.exit(1);
  }
  const demo = base.sources.some((s) => s.kind === 'demo');
  const body = JSON.stringify(base);
  const version = createHash('sha256').update(body).digest('hex').slice(0, 12);
  const latest = base.observations.map((o) => o.checked_at).concat(base.offers.map((o) => o.checked_at)).sort().pop() ?? '1970-01-01T00:00:00Z';
  const catalog: Catalog = { catalog_version: version, generated_at: latest, demo, ...base } as Catalog;
  if (checkOnly) {
    console.log(`OK · ${catalog.variants.length} varianter, ${catalog.observations.length} observationer, version ${version}`);
    return;
  }
  mkdirSync(join(root, 'src', 'generated'), { recursive: true });
  writeFileSync(join(root, 'src', 'generated', 'catalog.json'), JSON.stringify(catalog));
  console.log(`Katalog bygget · version ${version} · ${catalog.variants.length} varianter`);
}

if (process.argv[1] && process.argv[1].endsWith('build-catalog.ts')) main();
