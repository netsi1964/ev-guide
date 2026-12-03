// Prompt til at indsamle data om manglende elbiler hos andre LLM'er. Skabelonen ligger i prompts/data-collection-prompt.md,
// kandidatlisten i data/wanted-models.json.
import type { Variant } from './types';

/**
 * Status for en kandidat:
 * - `missing` (standard): menes solgt i Danmark, men har ingen varianter i kataloget endnu.
 * - `upcoming`: annonceret til Danmark, men endnu ikke til salg og uden dansk pris. Opret først varianter, når en dansk pris er offentliggjort.
 * - `no_dk_price`: sælges i Danmark, men en dansk pris er ikke dokumenteret.
 */
export type WantedStatus = 'missing' | 'upcoming' | 'no_dk_price';

export interface WantedModel {
  brand: string;
  model: string;
  priority: number;
  status?: WantedStatus;
  /** Kort begrundelse, fx hvad der er annonceret. Vises i prompten og på /data. */
  note?: string;
  /** ISO-dato for dansk lancering, hvis den er meldt ud. */
  expected_launch?: string;
  source_url?: string;
  verified_on?: string;
}

/** Fravalgt kandidat: undersøgt og ikke et dansk modelprogram. Står på listen, så den ikke bliver kandidat igen uden ny dokumentation. */
export interface ExcludedModel {
  brand: string;
  model: string;
  reason: string;
  source_url: string;
  verified_on: string;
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

/** Fravalgte modeller for ét mærke. */
export function excludedFor(excluded: ExcludedModel[], brand: string): ExcludedModel[] {
  return excluded.filter((e) => norm(e.brand) === norm(brand));
}

/** Linjen for én kandidat i prompten; kommende modeller og modeller uden dansk pris får en forklaring, så de ikke får gættede varianter. */
export function wantedLine(brand: string, w: WantedModel): string {
  const high = w.priority === 1 ? ' (high priority)' : '';
  if (w.status === 'upcoming') {
    const launch = w.expected_launch ? `, Danish launch ${w.expected_launch}` : '';
    return `- ${brand} ${w.model}${high} – UPCOMING: announced for Denmark${launch}, no Danish price published yet. Create no variants until a Danish price exists; otherwise report it under "Ikke fundet".${w.note ? ` ${w.note}` : ''}`;
  }
  if (w.status === 'no_dk_price') {
    return `- ${brand} ${w.model}${high} – NO VERIFIED DANISH PRICE so far. Create variants only when you find a Danish price per variant.${w.note ? ` ${w.note}` : ''}`;
  }
  return `- ${brand} ${w.model}${high}`;
}

/** Alle mærker fra kandidatlisten og kataloget, sorteret. */
export function allBrands(wanted: WantedModel[], variants: Variant[]): string[] {
  const byKey = new Map<string, string>();
  for (const b of [...variants.map((v) => v.brand), ...wanted.map((w) => w.brand)]) if (!byKey.has(norm(b))) byKey.set(norm(b), b);
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, 'da'));
}

/** Udfylder skabelonen for ét mærke. Teksten før første «---» er en vejledning til mennesker og fjernes. */
export function fillDataPrompt(template: string, brand: string, today: string, wanted: WantedModel[], variants: Variant[], excluded: ExcludedModel[] = []): string {
  const body = template.split(/^---$/m).slice(1).join('---').trim();
  const b = norm(brand);
  const missing = missingModels(wanted, variants).filter((w) => norm(w.brand) === b);
  const covered = new Map<string, string[]>();
  for (const v of variants.filter((v) => norm(v.brand) === b && v.status === 'active')) {
    covered.set(v.model, [...(covered.get(v.model) ?? []), `${v.trim} [${v.variant_id}]`]);
  }
  const missingText = missing.length
    ? missing.map((w) => wantedLine(brand, w)).join('\n')
    : `- No candidates are listed for ${brand}. Find the brand's current Danish line-up of battery-electric passenger cars yourself.`;
  const coveredText = covered.size
    ? [...covered].map(([model, trims]) => `- ${model}: ${trims.join(' · ')}`).join('\n')
    : '- Nothing yet.';
  const out = excludedFor(excluded, brand);
  const excludedText = out.length
    ? out.map((e) => `- ${e.brand} ${e.model}: ${e.reason} (checked ${e.verified_on}, ${e.source_url})`).join('\n')
    : `- None.`;
  return body
    .replaceAll('{MISSING}', missingText)
    .replaceAll('{EXCLUDED}', excludedText)
    .replaceAll('{COVERED}', coveredText)
    .replaceAll('{BRAND}', brand)
    .replaceAll('{TODAY}', today);
}
