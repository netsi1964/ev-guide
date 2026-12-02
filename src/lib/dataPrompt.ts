// Prompt til at indsamle data om manglende elbiler hos andre LLM'er. Skabelonen ligger i prompts/data-collection-prompt.md,
// kandidatlisten i data/wanted-models.json.
import type { Variant } from './types';

export interface WantedModel {
  brand: string;
  model: string;
  priority: number;
}

/** Sammenligningsnøgle: små bogstaver uden accenter, mellemrum og tegn («ID. Buzz» = «id buzz»). */
export const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/** Kandidater, der endnu ikke har en eneste variant i kataloget. */
export function missingModels(wanted: WantedModel[], variants: Variant[]): WantedModel[] {
  const have = new Set(variants.map((v) => norm(v.brand) + '|' + norm(v.model)));
  return wanted.filter((w) => !have.has(norm(w.brand) + '|' + norm(w.model)));
}

/** Alle mærker fra kandidatlisten og kataloget, sorteret. */
export function allBrands(wanted: WantedModel[], variants: Variant[]): string[] {
  const byKey = new Map<string, string>();
  for (const b of [...variants.map((v) => v.brand), ...wanted.map((w) => w.brand)]) if (!byKey.has(norm(b))) byKey.set(norm(b), b);
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'da'));
}

/** Udfylder skabelonen for ét mærke. Teksten før første «---» er en vejledning til mennesker og fjernes. */
export function fillDataPrompt(template: string, brand: string, today: string, wanted: WantedModel[], variants: Variant[]): string {
  const body = template.split(/^---$/m).slice(1).join('---').trim();
  const b = norm(brand);
  const missing = missingModels(wanted, variants).filter((w) => norm(w.brand) === b);
  const covered = new Map<string, string[]>();
  for (const v of variants.filter((v) => norm(v.brand) === b && v.status === 'active')) {
    covered.set(v.model, [...(covered.get(v.model) ?? []), `${v.trim} [${v.variant_id}]`]);
  }
  const missingText = missing.length
    ? missing.map((w) => `- ${brand} ${w.model}${w.priority === 1 ? ' (high priority)' : ''}`).join('\n')
    : `- No candidates are listed for ${brand}. Find the brand's current Danish line-up of battery-electric passenger cars yourself.`;
  const coveredText = covered.size
    ? [...covered].map(([model, trims]) => `- ${model}: ${trims.join(' · ')}`).join('\n')
    : '- Nothing yet.';
  return body
    .replaceAll('{MISSING}', missingText)
    .replaceAll('{COVERED}', coveredText)
    .replaceAll('{BRAND}', brand)
    .replaceAll('{TODAY}', today);
}
