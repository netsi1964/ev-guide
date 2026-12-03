// Katalogets huller: hvilke mærker mangler modeller, og hvilke modeller mangler foto.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { load } from '../../scripts/build-catalog';
import { modelKey } from '../../src/lib/catalog';
import { fillDataPrompt, missingModels, norm, type ExcludedModel, type WantedModel } from '../../src/lib/dataPrompt';
import { ROOT } from '../config';

export function loadCatalog() {
  return load();
}

export function wantedModels(): WantedModel[] {
  return JSON.parse(readFileSync(join(ROOT, 'data/wanted-models.json'), 'utf8')).models;
}

export function excludedModels(): ExcludedModel[] {
  return JSON.parse(readFileSync(join(ROOT, 'data/wanted-models.json'), 'utf8')).excluded ?? [];
}

/** Mærker med manglende modeller, sorteret efter flest højprioritets-modeller og derefter flest i alt. */
export function brandsWithGaps(): { brand: string; missing: WantedModel[] }[] {
  const missing = missingModels(wantedModels(), loadCatalog().variants as any);
  const byBrand = new Map<string, WantedModel[]>();
  for (const w of missing) byBrand.set(w.brand, [...(byBrand.get(w.brand) ?? []), w]);
  const high = (l: WantedModel[]) => l.filter((w) => w.priority === 1).length;
  return [...byBrand]
    .map(([brand, list]) => ({ brand, missing: list }))
    .sort((a, b) => high(b.missing) - high(a.missing) || b.missing.length - a.missing.length || a.brand.localeCompare(b.brand));
}

export function brandPrompt(brand: string, today: string): string {
  const template = readFileSync(join(ROOT, 'prompts/data-collection-prompt.md'), 'utf8');
  return fillDataPrompt(template, brand, today, wantedModels(), loadCatalog().variants as any, excludedModels());
}

/** Modeller i kataloget uden foto: model_key, mærke, model og familiefil (til scripts/commons-images.json). */
export function modelsWithoutImage(): { key: string; brand: string; model: string; family: string }[] {
  const c = loadCatalog();
  const withImage = new Set((c.images as any[]).map((i) => i.model_key).filter(Boolean));
  const out = new Map<string, { key: string; brand: string; model: string; family: string }>();
  for (const f of readdirSync(join(ROOT, 'data/families')).filter((f) => f.endsWith('.json') && f !== 'euroncap.json')) {
    for (const v of JSON.parse(readFileSync(join(ROOT, 'data/families', f), 'utf8')).variants) {
      const key = modelKey(v);
      if (v.status === 'active' && !withImage.has(key) && !out.has(key)) out.set(key, { key, brand: v.brand, model: v.model, family: f.replace(/\.json$/, '') });
    }
  }
  return [...out.values()];
}

export { norm };
