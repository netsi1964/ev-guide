// Deterministisk anbefaling jf. PRD-FEAT-002. Samme input + katalogversion = samme resultat.
import type { CatalogIndex } from './catalog';
import { formatObs, variantName } from './catalog';
import { applyScenario, deriveWishes, expectedKm } from './profile';
import { ownershipCost, weightedConsumption, type CarCosts, type CostResult } from './economics';
import type { Profile, Wish } from './types';

export interface Candidate {
  variant_id: string;
  name: string;
  price: number;
  score: number; // 0..1 – gennemsnit over alle valgte præferencer, ukendte bidrager 0
  assessed: number;
  total_prefs: number;
  unknown_prefs: string[];
  cost: CostResult | null;
  cost_notes: string[];
  reasons: string[];
  compromises: string[];
  checks: string[];
  role?: string;
  /** Krav, der kun er opfyldt med en værdi for hele modellen (kun med modelLevel). */
  model_level_only?: Wish[];
}

export interface Blocked {
  variant_id: string;
  name: string;
  failed: Wish[];
  undocumented: Wish[];
}

export interface Relaxation {
  key: string;
  label_da: string;
  gain: number; // antal kandidater der bliver egnede
  consequence_da: string;
}

export interface Recommendation {
  catalog_version: string;
  primary: Candidate | null;
  alternatives: Candidate[];
  eligible: Candidate[];
  blocked: Blocked[]; // afvist pga. krav der fejler
  undocumented_only: Blocked[]; // mangler dokumentation, intet krav fejler
  coverage: { assessed: number; total: number; may_change_ranking: boolean };
  relaxations: Relaxation[];
  hard: Wish[];
  prefs: Wish[];
}

function clamp01(x: number) {
  return Math.min(1, Math.max(0, x));
}

export function carCostsFor(idx: CatalogIndex, variantId: string, p: Profile, today: string): { car: CarCosts; notes: string[] } | null {
  const price = idx.price(variantId, today, p.assumptions.financing_net_cost > 0);
  if (!price) return null;
  const a = applyScenario(p.assumptions);
  const mixed = idx.resolve(variantId, 'consumption_mixed', false);
  const hw = idx.resolve(variantId, 'consumption_highway', false);
  const wt = idx.resolve(variantId, 'consumption_winter', false);
  const w = weightedConsumption(
    { mixed: (mixed?.value as number) ?? null, highway: (hw?.value as number) ?? null, winter: (wt?.value as number) ?? null },
    p.highway_share,
    p.winter_share
  );
  if (w.value == null) return null;
  const basis = mixed?.obs.context?.measured_at;
  const taxObs = idx.resolve(variantId, 'tax_half_year_dkk');
  const notes = [...w.assumptions];
  if (taxObs) notes.push('Ejerafgift fra importørens oplysning');
  const start = price.price;
  return {
    notes,
    car: {
      fuel: 'ev',
      start_value: start,
      residual_value: (start * a.residual_pct_ev) / 100,
      consumption: w.value,
      consumption_at_battery: basis === 'battery',
      tax_per_year: taxObs ? (taxObs.value as number) * 2 : a.tax_per_year_ev,
      insurance_per_year: a.insurance_per_year,
      service_per_year: a.service_per_year,
      tires_per_year: a.tires_per_year,
      financing_cost: a.financing_net_cost,
      installation: a.installation_dkk,
      subscription_per_month: a.subscription_per_month,
    },
  };
}

export function currentCarCosts(p: Profile): CarCosts | null {
  const c = p.current_car;
  if (!c) return null;
  return {
    fuel: c.fuel,
    start_value: c.sale_value_today,
    residual_value: c.residual_at_horizon,
    consumption: c.consumption,
    consumption_at_battery: false,
    tax_per_year: c.tax_per_year,
    insurance_per_year: c.insurance_per_year,
    service_per_year: c.service_per_year,
    tires_per_year: c.tires_per_year,
    financing_cost: c.remaining_financing_cost,
    installation: 0,
    subscription_per_month: 0,
  };
}

export function costFor(idx: CatalogIndex, variantId: string, p: Profile, today: string): { cost: CostResult | null; notes: string[] } {
  const c = carCostsFor(idx, variantId, p, today);
  if (!c) return { cost: null, notes: ['Forbrug eller pris mangler – ejerøkonomi kan ikke beregnes'] };
  const a = applyScenario(p.assumptions);
  return {
    cost: ownershipCost(c.car, { km_per_year: expectedKm(p), horizon_months: p.horizon_months }, p.charging_mix, a),
    notes: c.notes,
  };
}

function scorePref(idx: CatalogIndex, vid: string, w: Wish): number | null {
  const facet = idx.facetById.get(w.facet_id);
  const r = idx.resolve(vid, w.facet_id);
  if (!r || typeof r.value !== 'number') return null;
  const t = facet?.thresholds;
  if (t) return clamp01((r.value - t.min) / (t.best - t.min));
  // uden tærskler: bestå/ikke bestå mod ønskets værdi
  return idx.evaluate(vid, w, '9999-12-31').verdict === 'pass' ? 1 : 0;
}

export function recommend(idx: CatalogIndex, p: Profile, today: string, suggest = true, opts: { modelLevel?: boolean } = {}): Recommendation {
  const { hard, prefs } = deriveWishes(p);
  const variants = idx.catalog.variants.filter((v) => v.status === 'active' && v.order_status !== 'discontinued');
  const eligible: Candidate[] = [];
  const blocked: Blocked[] = [];
  const undocumented_only: Blocked[] = [];

  for (const v of variants) {
    if (!idx.price(v.variant_id, today)) continue; // ingen gældende pris
    const failed: Wish[] = [];
    const undocumented: Wish[] = [];
    const modelOnly: Wish[] = [];
    for (const h of hard) {
      const e = idx.evaluate(v.variant_id, h, today, opts);
      if (e.verdict === 'fail') failed.push(h);
      else if (e.verdict === 'unknown') undocumented.push(h);
      else if (opts.modelLevel && idx.evaluate(v.variant_id, h, today).verdict !== 'pass') modelOnly.push(h);
    }
    if (failed.length) {
      blocked.push({ variant_id: v.variant_id, name: variantName(v), failed, undocumented });
      continue;
    }
    if (undocumented.length) {
      undocumented_only.push({ variant_id: v.variant_id, name: variantName(v), failed, undocumented });
      continue;
    }
    const price = idx.price(v.variant_id, today)!.price;
    let sum = 0;
    let assessed = 0;
    const unknown: string[] = [];
    const reasons: string[] = [];
    const compromises: string[] = [];
    for (const w of prefs) {
      const s = scorePref(idx, v.variant_id, w);
      if (s === null) {
        unknown.push(w.facet_id);
        continue;
      }
      assessed++;
      sum += s;
      const label = w.label_da ?? w.facet_id;
      if (s >= 0.75) reasons.push(`${label}: ${fmt(idx, v.variant_id, w.facet_id)}`);
      else if (s <= 0.25) compromises.push(`${label}: ${fmt(idx, v.variant_id, w.facet_id)} (svagt)`);
    }
    for (const h of hard) reasons.push(`Opfylder krav: ${h.label_da ?? h.facet_id}`);
    const { cost, notes } = costFor(idx, v.variant_id, p, today);
    if (unknown.length) compromises.push(`${unknown.length} valgt(e) præference(r) kan ikke vurderes (manglende data)`);
    const checks = ['Prøv bagsæde, bagagerum og betjening på prøveturen', 'Bekræft pris, levering og udstyr hos den danske forhandler'];
    if (p.expected_usage.longest_trip_km) checks.push('Test ladekurven på en reel langtur om vinteren');
    eligible.push({
      variant_id: v.variant_id,
      name: variantName(v),
      price,
      score: prefs.length ? sum / prefs.length : 0,
      assessed,
      total_prefs: prefs.length,
      unknown_prefs: unknown,
      cost,
      cost_notes: notes,
      reasons,
      compromises,
      checks,
      ...(modelOnly.length ? { model_level_only: modelOnly } : {}),
    });
  }

  eligible.sort(
    (a, b) =>
      b.score - a.score ||
      (a.cost?.monthly ?? Infinity) - (b.cost?.monthly ?? Infinity) ||
      a.variant_id.localeCompare(b.variant_id)
  );

  const primary = eligible[0] ?? null;
  if (primary) primary.role = 'Anbefaling';
  const rest = eligible.slice(1);
  const alternatives: Candidate[] = [];
  if (primary) {
    const cheaper = rest
      .filter((c) => c.cost && primary.cost && c.cost.monthly < primary.cost.monthly)
      .sort((a, b) => a.cost!.monthly - b.cost!.monthly || a.variant_id.localeCompare(b.variant_id))[0];
    if (cheaper) {
      cheaper.role = `Lavere månedlig omkostning (${Math.round(primary.cost!.monthly - cheaper.cost!.monthly).toLocaleString('da-DK')} kr./md. billigere)`;
      alternatives.push(cheaper);
    }
    const longTrip = rest
      .filter((c) => !alternatives.includes(c))
      .map((c) => ({ c, r: idx.resolve(c.variant_id, 'range_winter_km')?.value as number | undefined }))
      .filter((x) => x.r !== undefined)
      .sort((a, b) => b.r! - a.r! || a.c.variant_id.localeCompare(b.c.variant_id))[0];
    const primaryR = idx.resolve(primary.variant_id, 'range_winter_km')?.value as number | undefined;
    if (longTrip && (primaryR === undefined || longTrip.r! > primaryR)) {
      longTrip.c.role = `Bedre langtur (vinterrækkevidde ${longTrip.r} km)`;
      alternatives.push(longTrip.c);
    }
  }

  // Dækning og om manglende oplysninger kan ændre rangeringen
  let may_change = false;
  if (primary) {
    for (const c of rest) {
      const maxGain = prefs.length ? c.unknown_prefs.length / prefs.length : 0;
      if (maxGain > 0 && primary.score - c.score <= maxGain) may_change = true;
    }
  }
  const totalSlots = eligible.reduce((s, c) => s + c.total_prefs, 0);
  const assessedSlots = eligible.reduce((s, c) => s + c.assessed, 0);

  // Lempelser: foreslås kun, hvis ingen egnede kandidater findes
  const relaxations: Relaxation[] = [];
  if (!eligible.length && suggest) {
    for (const h of hard) {
      const key = h.key ?? h.facet_id;
      const trial = { ...p, relaxed: [...p.relaxed, key] };
      const r = recommend2(idx, trial, today);
      if (r > 0) {
        relaxations.push({
          key,
          label_da: h.label_da ?? h.facet_id,
          gain: r,
          consequence_da: `Kravet «${h.label_da ?? h.facet_id}» bliver en præference. ${r} bil(er) bliver egnede, men nogle opfylder det ikke.`,
        });
      }
    }
    relaxations.sort((a, b) => b.gain - a.gain || a.key.localeCompare(b.key));
  }

  return {
    catalog_version: idx.catalog.catalog_version,
    primary,
    alternatives,
    eligible,
    blocked,
    undocumented_only,
    coverage: { assessed: assessedSlots, total: totalSlots, may_change_ranking: may_change },
    relaxations,
    hard,
    prefs,
  };
}

function recommend2(idx: CatalogIndex, p: Profile, today: string): number {
  return recommend(idx, p, today, false).eligible.length;
}

function fmt(idx: CatalogIndex, vid: string, facetId: string): string {
  const r = idx.resolve(vid, facetId);
  const unit = idx.facetById.get(facetId)?.unit;
  return r ? formatObs(r.obs, unit) : 'ukendt';
}
