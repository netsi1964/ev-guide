// Prompt til "Åbn sammenligning i ChatGPT". Skabelonen ligger i prompts/compare-prompt.md.
import type { CatalogIndex } from './catalog';
import { isRange, variantName } from './catalog';
import { costFor, recommend } from './recommend';
import { deriveWishes, expectedKm } from './profile';
import type { Profile } from './types';

/** Over denne længde kopieres prompten i stedet for at blive lagt i URL'en. */
export const MAX_URL_LENGTH = 12000;

type Fact = [value: number | string | boolean, evidence: string, source: string, checked_on: string, test_context: string | null, applicability: string];

export function comparePayload(idx: CatalogIndex, ids: string[], p: Profile | null, today: string) {
  // Uden aktivt tilvalg må hverken profilen eller afledte felter beregnes.
  const rec = p === null ? null : recommend(idx, p, today, false);
  const publisher = new Map(idx.catalog.sources.map((s) => [s.source_id, s.publisher]));
  // Kilder samles i én liste og refereres med korte nøgler (S1, S2 …), så prompten kan ligge i en URL.
  const sources: Record<string, string> = {};
  const sourceKey = new Map<string, string>();
  const ref = (sourceId: string) => {
    let k = sourceKey.get(sourceId);
    if (!k) {
      k = `S${sourceKey.size + 1}`;
      sourceKey.set(sourceId, k);
      sources[k] = publisher.get(sourceId) ?? sourceId;
    }
    return k;
  };
  const cars = ids.flatMap((id) => {
    const v = idx.variant(id);
    if (!v) return [];
    const price = idx.price(id, today);
    const o = price?.offer;
    const priceNote = o
      ? [
          o.kind === 'list' ? 'list price' : o.kind === 'campaign' ? 'campaign' : 'campaign, requires financing',
          o.valid_until ? (o.valid_until < today ? `expired ${o.valid_until} (not confirmed)` : `valid until ${o.valid_until}`) : null,
          price!.delivery_known ? null : 'delivery cost unknown',
          price!.official ? null : `unofficial price from ${price!.publisher}, not from the importer`,
          o.conditions,
        ].filter(Boolean).join('; ')
      : 'no current price';
    const facts: Record<string, Fact> = {};
    for (const f of idx.catalog.facets) {
      const r = idx.resolve(id, f.facet_id, false);
      if (!r) continue;
      const ctx = Object.entries(r.obs.context).map(([k, x]) => `${k}=${x}`).join(', ');
      const value = isRange(r.obs) ? `${r.obs.value}–${r.obs.value_max} (interval)` : r.value;
      facts[f.unit ? `${f.label_da} (${f.unit})` : f.label_da] = [value, r.obs.evidence_kind, ref(r.obs.source_id), r.obs.checked_at.slice(0, 10), ctx || null, r.obs.applicability];
    }
    const personal = p !== null && rec !== null ? (() => {
      const { cost } = costFor(idx, id, p, today);
      const blocked = rec.blocked.find((b) => b.variant_id === id);
      const undoc = rec.undocumented_only.find((b) => b.variant_id === id);
      const meets = rec.eligible.some((c) => c.variant_id === id)
        ? 'yes'
        : blocked
          ? `no: ${blocked.failed.map((w) => w.label_da).join('; ')}`
          : undoc
            ? `unknown: ${undoc.undocumented.map((w) => w.label_da).join('; ')}`
            : 'unknown: not assessed (discontinued or no price)';
      return {
        monthly_cost_dkk: cost ? Math.round(cost.monthly) : null,
        total_cost_dkk: cost ? Math.round(cost.total) : null,
        cost_horizon_months: p.horizon_months,
        meets_requirements: meets,
      };
    })() : {};
    return [{
      name: variantName(v),
      generation: v.generation,
      model_year: v.model_year,
      drivetrain: v.drivetrain,
      order_status: v.order_status,
      price_dkk: price?.price ?? null,
      price_note: priceNote,
      ...personal,
      facts,
    }];
  });
  return { cars, sources, profile: p === null ? null : profileSummary(p) };
}

/** Kun det, der betyder noget for valget – ingen rå antagelser om forsikring o.l. */
export function profileSummary(p: Profile) {
  const { hard, prefs } = deriveWishes(p);
  return {
    km_per_year: expectedKm(p),
    longest_trip_km: p.expected_usage.longest_trip_km,
    extra_trips_per_year: p.expected_usage.extra_trips_per_year,
    charging_mix_pct: p.charging_mix,
    highway_share_pct: Math.round(p.highway_share * 100),
    winter_share_pct: Math.round(p.winter_share * 100),
    budget_max_dkk: p.budget.max_price_dkk,
    horizon_months: p.horizon_months,
    cost_scenario: p.assumptions.scenario,
    first_time_buyer: p.first_time_buyer,
    current_car_fuel: p.current_car?.fuel ?? null,
    requirements: hard.map((w) => w.label_da ?? w.facet_id),
    preferences: prefs.map((w) => w.label_da ?? w.facet_id),
  };
}

export function fillComparePrompt(template: string, vars: { catalogVersion: string; today: string; cars: unknown; sources: unknown; profile: unknown | null }): string {
  const values: Record<string, string> = {
    CATALOG_VERSION: vars.catalogVersion,
    TODAY: vars.today,
    CARS_JSON: JSON.stringify(vars.cars),
    SOURCES_JSON: JSON.stringify(vars.sources),
    PROFILE_JSON: vars.profile == null ? 'null' : JSON.stringify(vars.profile),
  };
  return template
    .replace(/<!--[\s\S]*?-->\s*/g, '')
    .replace(/\{\{([A-Z_]+)\}\}/g, (m, k: string) => values[k] ?? m)
    .trim();
}

export function chatGptUrl(prompt: string): string {
  return `https://chatgpt.com/?q=${encodeURIComponent(prompt)}`;
}
