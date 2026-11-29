import { describe, expect, it } from 'vitest';
import { activeOffer, annualKm, blendedKwhPrice, chargingStops, ownershipCost, weightedConsumption, type CarCosts } from '../src/lib/economics';
import { defaultAssumptions } from '../src/lib/profile';
import type { ChargingMix, Offer } from '../src/lib/types';

const a = defaultAssumptions();
const mix: ChargingMix = { home: 70, work: 0, public_ac: 10, dc: 20 };
const ev: CarCosts = {
  fuel: 'ev', start_value: 400000, residual_value: 200000, consumption: 16, consumption_at_battery: false,
  tax_per_year: 1400, insurance_per_year: 7000, service_per_year: 2500, tires_per_year: 2000,
  financing_cost: 0, installation: 0, subscription_per_month: 0,
};
const usage = { km_per_year: 15000, horizon_months: 36 };

describe('ejerøkonomi', () => {
  it('identiske biler giver nul forskel', () => {
    const x = ownershipCost(ev, usage, mix, a);
    const y = ownershipCost({ ...ev }, usage, mix, a);
    expect(x.total - y.total).toBe(0);
    expect(x.monthly - y.monthly).toBe(0);
  });
  it('0 km giver 0 i energi, men faste omkostninger består', () => {
    const r = ownershipCost(ev, { ...usage, km_per_year: 0 }, mix, a);
    expect(r.energy).toBe(0);
    expect(r.energy_kwh_total).toBe(0);
    expect(r.depreciation).toBe(200000);
    expect(r.total).toBeGreaterThan(0);
  });
  it('værditab = startværdi − restværdi; historisk købspris indgår ikke', () => {
    const r = ownershipCost(ev, usage, mix, a);
    expect(r.depreciation).toBe(200000);
  });
  it('dieselreference bruger liter/100 km × literpris', () => {
    const diesel: CarCosts = { ...ev, fuel: 'diesel', consumption: 5 };
    const r = ownershipCost(diesel, usage, mix, a);
    expect(r.energy).toBeCloseTo(((45000 * 5) / 100) * a.fossil_price_per_liter, 6);
    expect(r.energy_kwh_total).toBe(0);
  });
  it('stikmåling får intet ekstra ladetab; batterimåling dividerer med virkningsgrad', () => {
    const plug = ownershipCost(ev, usage, mix, a);
    const batt = ownershipCost({ ...ev, consumption_at_battery: true }, usage, mix, a);
    expect(batt.energy / plug.energy).toBeCloseTo(1 / a.charge_efficiency, 6);
  });
  it('ladeandele skal summere til 100 %', () => {
    expect(() => blendedKwhPrice({ home: 50, work: 0, public_ac: 10, dc: 20 }, a.price_kwh)).toThrow();
    expect(blendedKwhPrice({ home: 100, work: 0, public_ac: 0, dc: 0 }, a.price_kwh)).toBe(a.price_kwh.home);
  });
  it('finansiering tæller som nettoomkostning, kontant giver 0', () => {
    const cash = ownershipCost(ev, usage, mix, a);
    const fin = ownershipCost({ ...ev, financing_cost: 30000 }, usage, mix, a);
    expect(fin.total - cash.total).toBe(30000);
  });
  it('ændring af ladepris, værditab og forbrug flytter totalen i forventet retning', () => {
    const base = ownershipCost(ev, usage, mix, a);
    const pricier = ownershipCost(ev, usage, mix, { ...a, price_kwh: { ...a.price_kwh, home: a.price_kwh.home + 1 } });
    expect(pricier.energy).toBeGreaterThan(base.energy);
    const lowerResidual = ownershipCost({ ...ev, residual_value: 150000 }, usage, mix, a);
    expect(lowerResidual.total - base.total).toBe(50000);
    const thirstier = ownershipCost({ ...ev, consumption: 20 }, usage, mix, a);
    expect(thirstier.energy).toBeGreaterThan(base.energy);
  });
  it('installation og abonnement tælles én gang og vises særskilt', () => {
    const r = ownershipCost({ ...ev, installation: 8000, subscription_per_month: 100 }, usage, mix, a);
    expect(r.installation).toBe(8000);
    expect(r.subscription).toBe(3600);
    expect(r.total).toBeCloseTo(r.core_total + 8000 + 3600, 6);
  });
});

describe('tilbud', () => {
  const base: Offer = { offer_id: 'l', variant_id: 'v', kind: 'list', price_dkk: 400000, delivery_dkk: null, conditions: null, option_ids: [], valid_from: null, valid_until: null, source_id: 's', checked_at: '2026-11-29T00:00:00Z' };
  const camp: Offer = { ...base, offer_id: 'c', kind: 'campaign', price_dkk: 380000, valid_from: '2026-01-01', valid_until: '2026-06-30' };
  it('annulleret/udløbet kampagne bruges ikke', () => {
    expect(activeOffer([base, camp], '2026-11-29', { financed: false })?.offer_id).toBe('l');
    expect(activeOffer([base, camp], '2026-05-01', { financed: false })?.offer_id).toBe('c');
  });
  it('finansieringskampagne kun ved finansiering', () => {
    const f: Offer = { ...camp, offer_id: 'f', kind: 'campaign_financing', valid_until: '2027-01-01' };
    expect(activeOffer([base, f], '2026-11-29', { financed: false })?.offer_id).toBe('l');
    expect(activeOffer([base, f], '2026-11-29', { financed: true })?.offer_id).toBe('f');
  });
  it('kampagne uden slutdato er ugyldig', () => {
    expect(activeOffer([base, { ...camp, valid_until: null }], '2026-05-01', { financed: false })?.offer_id).toBe('l');
  });
});

describe('forbrug og ture', () => {
  it('vægter motorvej og vinter', () => {
    const r = weightedConsumption({ mixed: 16, highway: 20, winter: 20 }, 0.5, 0.5);
    expect(r.value).toBeCloseTo(18 * (0.5 + 0.5 * 1.25), 6);
  });
  it('ukendt led giver note, ikke fordel', () => {
    const r = weightedConsumption({ mixed: 16, highway: null, winter: null }, 0.5, 0.5);
    expect(r.value).toBe(16);
    expect(r.assumptions.length).toBe(2);
  });
  it('ladestop ud fra afstand, forbrug og ladevindue', () => {
    expect(chargingStops({ distance_km: 100, consumption_kwh100: 16, usable_kwh: 60, start_soc: 1, arrival_soc: 0.1, max_charge_soc: 0.8 })).toBe(0);
    expect(chargingStops({ distance_km: 800, consumption_kwh100: 20, usable_kwh: 60, start_soc: 0.9, arrival_soc: 0.1, max_charge_soc: 0.8 })).toBeGreaterThanOrEqual(2);
  });
  it('årskørsel tæller ikke ture to gange', () => {
    expect(annualKm({ km_per_week: 200, extra_trips_per_year: 4, extra_trip_km: 500 })).toBe(200 * 48 + 2000);
  });
});
