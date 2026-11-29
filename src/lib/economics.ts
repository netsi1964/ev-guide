// Ejerøkonomi jf. PRD-FEAT-005. Rene funktioner, ingen sideeffekter.
import type { Assumptions, ChargingMix, Offer } from './types';

export interface CarCosts {
  fuel: 'petrol' | 'diesel' | 'hybrid' | 'ev';
  /** Startværdi: kontantpris inkl. levering (ny bil) eller salgsværdi i dag (nuværende bil). */
  start_value: number;
  /** Forventet værdi ved horisonten. */
  residual_value: number;
  /** kWh/100 km (ev) eller l/100 km (fossil) – scenarievægtet. */
  consumption: number;
  /** For ev: sand hvis tallet er målt i batteriet (ladetab lægges på), falsk hvis målt ved stikket. */
  consumption_at_battery?: boolean;
  tax_per_year: number;
  insurance_per_year: number;
  service_per_year: number;
  tires_per_year: number;
  /** Nettofinansieringsomkostning (renter + gebyrer) over horisonten. 0 ved kontantkøb. */
  financing_cost: number;
  /** Særskilte poster – tælles kun én gang. */
  installation: number;
  subscription_per_month: number;
}

export interface UsageInput {
  km_per_year: number;
  horizon_months: number;
}

export interface CostResult {
  months: number;
  km_total: number;
  depreciation: number;
  financing: number;
  energy: number;
  tax: number;
  insurance: number;
  service_tires: number;
  /** Fælles kontant økonomi uden særskilte poster */
  core_total: number;
  installation: number;
  subscription: number;
  /** core_total + installation + subscription (hver tæller én gang) */
  total: number;
  monthly: number;
  energy_kwh_total: number;
}

export function validMix(mix: ChargingMix): boolean {
  return Math.abs(mix.home + mix.work + mix.public_ac + mix.dc - 100) < 0.5;
}

/** Vægtet pris pr. kWh ud fra energiens fordeling mellem ladeformer. */
export function blendedKwhPrice(mix: ChargingMix, price: Assumptions['price_kwh']): number {
  if (!validMix(mix)) throw new Error('Ladeandele skal summere til 100 %');
  return (mix.home * price.home + mix.work * price.work + mix.public_ac * price.public_ac + mix.dc * price.dc) / 100;
}

export function energyCost(
  car: Pick<CarCosts, 'fuel' | 'consumption' | 'consumption_at_battery'>,
  km_total: number,
  mix: ChargingMix,
  a: Pick<Assumptions, 'price_kwh' | 'fossil_price_per_liter' | 'charge_efficiency'>
): { cost: number; kwh: number } {
  if (km_total <= 0) return { cost: 0, kwh: 0 };
  if (car.fuel === 'ev') {
    // Målt i batteriet → divider med virkningsgrad. Målt ved stikket → ingen ekstra ladetab.
    const netKwh = (km_total * car.consumption) / 100;
    const kwh = car.consumption_at_battery ? netKwh / a.charge_efficiency : netKwh;
    return { cost: kwh * blendedKwhPrice(mix, a.price_kwh), kwh };
  }
  // Fossil reference (hybrid regnes som brændstofbil i referencen)
  return { cost: ((km_total * car.consumption) / 100) * a.fossil_price_per_liter, kwh: 0 };
}

export function ownershipCost(car: CarCosts, usage: UsageInput, mix: ChargingMix, a: Assumptions): CostResult {
  const months = usage.horizon_months;
  const years = months / 12;
  const km_total = Math.max(0, usage.km_per_year) * years;
  const depreciation = car.start_value - car.residual_value; // historisk købspris/afdrag indgår aldrig
  const e = energyCost(car, km_total, mix, a);
  const tax = car.tax_per_year * years;
  const insurance = car.insurance_per_year * years;
  const service_tires = (car.service_per_year + car.tires_per_year) * years;
  const core_total = depreciation + car.financing_cost + e.cost + tax + insurance + service_tires;
  const subscription = car.subscription_per_month * months;
  const total = core_total + car.installation + subscription;
  return {
    months,
    km_total,
    depreciation,
    financing: car.financing_cost,
    energy: e.cost,
    tax,
    insurance,
    service_tires,
    core_total,
    installation: car.installation,
    subscription,
    total,
    monthly: months > 0 ? total / months : 0,
    energy_kwh_total: e.kwh,
  };
}

/** Scenarievægtet forbrug: motorvejsandel og vinterandel. Ukendte led falder tilbage til blandet med markering. */
export function weightedConsumption(
  obs: { mixed: number | null; highway: number | null; winter: number | null },
  highway_share: number,
  winter_share: number
): { value: number | null; assumptions: string[] } {
  const notes: string[] = [];
  if (obs.mixed == null) return { value: null, assumptions: ['Blandet forbrug ukendt'] };
  let summer = obs.mixed;
  if (obs.highway != null) summer = (1 - highway_share) * obs.mixed + highway_share * obs.highway;
  else if (highway_share > 0) notes.push('Motorvejsforbrug ukendt – blandet forbrug bruges');
  let value = summer;
  if (obs.winter != null) {
    const factor = obs.winter / obs.mixed;
    value = summer * (1 - winter_share + winter_share * factor);
  } else if (winter_share > 0) notes.push('Vinterforbrug ukendt – sommerforbrug bruges');
  return { value, assumptions: notes };
}

/** Vælg gældende tilbud: kampagner kun inden for datointerval; finansieringskampagner kun hvis ønsket. */
export function activeOffer(offers: Offer[], today: string, opts: { financed: boolean }): Offer | null {
  const valid = offers.filter((o) => {
    if (o.kind === 'list') return true;
    if (o.kind === 'campaign_financing' && !opts.financed) return false;
    if (!o.valid_until) return false; // kampagner kræver dokumenteret datogrundlag
    if (o.valid_from && o.valid_from > today) return false;
    return o.valid_until >= today;
  });
  if (!valid.length) return null;
  return valid.slice().sort((a, b) => a.price_dkk - b.price_dkk || a.offer_id.localeCompare(b.offer_id))[0];
}

/** Antal ladestop ved lang tur: afstand, forbrug, brugbare kWh, start-/ankomst-/ladevindue. */
export function chargingStops(p: {
  distance_km: number;
  consumption_kwh100: number;
  usable_kwh: number;
  start_soc: number; // 0..1
  arrival_soc: number;
  max_charge_soc: number;
}): number {
  const need = (p.distance_km * p.consumption_kwh100) / 100;
  const available = (p.start_soc - p.arrival_soc) * p.usable_kwh;
  if (need <= available) return 0;
  const perStop = (p.max_charge_soc - p.arrival_soc) * p.usable_kwh;
  if (perStop <= 0) return Infinity;
  // første strækning bruger start_soc → arrival_soc; efterfølgende ladestop tilfører op til max_charge_soc
  const firstLeg = (p.start_soc - p.arrival_soc) * p.usable_kwh;
  return Math.ceil((need - firstLeg) / perStop);
}

/** Årligt kilometertal fra uge + ekstra ture – ture tælles ikke to gange. */
export function annualKm(u: { km_per_week: number; weeks?: number; extra_trips_per_year: number; extra_trip_km: number }): number {
  const weeks = u.weeks ?? 48; // 4 uger reserveret til ferie/ture, som dækkes af ekstra ture
  return Math.round(u.km_per_week * weeks + u.extra_trips_per_year * u.extra_trip_km);
}
