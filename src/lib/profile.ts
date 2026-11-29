// Brugerprofil: lokalt gemt, aldrig i delingslink. PRD-SEC-007.
import type { Assumptions, Profile, Wish, Importance } from './types';
import { annualKm } from './economics';

export const SCHEMA_VERSION = 1;
const KEY = 'elbil-guide:profile';

export function defaultAssumptions(): Assumptions {
  // Standardskøn – ikke kildebelagte. Brugeren kan redigere alle tal.
  return {
    price_kwh: { home: 2.5, work: 1.5, public_ac: 4.0, dc: 4.5 },
    fossil_price_per_liter: 13.5,
    residual_pct_ev: 50,
    insurance_per_year: 7000,
    service_per_year: 2500,
    tires_per_year: 2000,
    tax_per_year_ev: 1400,
    charge_efficiency: 0.88,
    financing_net_cost: 0,
    installation_dkk: 0,
    subscription_per_month: 0,
    scenario: 'mid',
  };
}

export function defaultProfile(): Profile {
  return {
    schema_version: SCHEMA_VERSION,
    current_car: null,
    first_time_buyer: false,
    current_usage: null,
    expected_usage: {
      km_per_year: 15000,
      km_per_week: null,
      extra_trips_per_year: null,
      extra_trip_km: null,
      longest_trip_km: 300,
    },
    charging_mix: { home: 70, work: 0, public_ac: 10, dc: 20 },
    budget: { max_price_dkk: null },
    hard_requirements: [],
    preferences: [],
    horizon_months: 36,
    highway_share: 0.4,
    winter_share: 0.4,
    assumptions: defaultAssumptions(),
    answers: {},
    relaxed: [],
  };
}

export type StorageStatus = 'ok' | 'blocked' | 'full';

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultProfile();
    const p = JSON.parse(raw) as Profile;
    if (p.schema_version !== SCHEMA_VERSION) return defaultProfile();
    return { ...defaultProfile(), ...p, assumptions: { ...defaultAssumptions(), ...p.assumptions } };
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(p: Profile): StorageStatus {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return 'ok';
  } catch (e) {
    return e instanceof DOMException && e.name === 'QuotaExceededError' ? 'full' : 'blocked';
  }
}

export function deleteProfile(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignoreres – UI viser status ved gem */
  }
}

/** Scenarie justerer restværdi og energipriser; tallene forbliver redigerbare. */
export function applyScenario(a: Assumptions): Assumptions {
  if (a.scenario === 'mid') return a;
  const f = a.scenario === 'low' ? 0.85 : 1.15; // lavt/højt skøn for energipris
  const dres = a.scenario === 'low' ? 5 : -5; // lavt omkostningsskøn = højere restværdi
  return {
    ...a,
    residual_pct_ev: a.residual_pct_ev + dres,
    price_kwh: {
      home: a.price_kwh.home * f,
      work: a.price_kwh.work * f,
      public_ac: a.price_kwh.public_ac * f,
      dc: a.price_kwh.dc * f,
    },
    fossil_price_per_liter: a.fossil_price_per_liter * f,
  };
}

export function expectedKm(p: Profile): number {
  const u = p.expected_usage;
  if (u.km_per_year != null) return u.km_per_year;
  if (u.km_per_week != null) {
    return annualKm({ km_per_week: u.km_per_week, extra_trips_per_year: u.extra_trips_per_year ?? 0, extra_trip_km: u.extra_trip_km ?? 0 });
  }
  return 0;
}

// ---- Ønsker ud fra svar ----

export interface WishDef {
  key: string;
  label_da: string;
  /** Hvilke svar der gør ønsket relevant */
  build(a: Profile['answers']): Omit<Wish, 'importance'> | null;
  defaultImportance: Importance;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export const WISH_DEFS: WishDef[] = [
  {
    key: 'seats',
    label_da: 'Antal sæder',
    defaultImportance: 'requirement',
    build: (a) => (num(a.seats) && num(a.seats)! > 0 ? { facet_id: 'seats', op: 'gte', value: num(a.seats)!, label_da: `Mindst ${a.seats} sæder` } : null),
  },
  {
    key: 'isofix',
    label_da: 'ISOFIX-pladser',
    defaultImportance: 'requirement',
    build: (a) => (num(a.isofix) && num(a.isofix)! > 0 ? { facet_id: 'isofix_count', op: 'gte', value: num(a.isofix)!, label_da: `Mindst ${a.isofix} ISOFIX-pladser` } : null),
  },
  {
    key: 'trunk',
    label_da: 'Bagagerum',
    defaultImportance: 'requirement',
    build: (a) => (num(a.trunk_l) && num(a.trunk_l)! > 0 ? { facet_id: 'trunk_l', op: 'gte', value: num(a.trunk_l)!, label_da: `Mindst ${a.trunk_l} l bagagerum` } : null),
  },
  {
    key: 'tow',
    label_da: 'Træk',
    defaultImportance: 'requirement',
    build: (a) => (num(a.tow_kg) && num(a.tow_kg)! > 0 ? { facet_id: 'tow_braked_kg', op: 'gte', value: num(a.tow_kg)!, label_da: `Kan trække mindst ${a.tow_kg} kg (med bremser)` } : null),
  },
  {
    key: 'parking',
    label_da: 'Parkering (bredde)',
    defaultImportance: 'requirement',
    build: (a) => (num(a.parking_width_mm) && num(a.parking_width_mm)! > 0 ? { facet_id: 'width_mm', op: 'lte', value: num(a.parking_width_mm)!, label_da: `Højst ${a.parking_width_mm} mm bred (uden spejle)` } : null),
  },
  {
    key: 'length',
    label_da: 'Maks. længde (garage/carport)',
    defaultImportance: 'requirement',
    build: (a) => (num(a.max_length_mm) && num(a.max_length_mm)! > 0 ? { facet_id: 'length_mm', op: 'lte', value: num(a.max_length_mm)!, label_da: `Højst ${a.max_length_mm} mm lang` } : null),
  },
  {
    key: 'height',
    label_da: 'Maks. højde (garage/p-hus)',
    defaultImportance: 'requirement',
    build: (a) => (num(a.max_height_mm) && num(a.max_height_mm)! > 0 ? { facet_id: 'height_mm', op: 'lte', value: num(a.max_height_mm)!, label_da: `Højst ${a.max_height_mm} mm høj` } : null),
  },
  {
    key: 'small_turning',
    label_da: 'Lille venderadius (nem at manøvrere)',
    defaultImportance: 'preference',
    build: () => ({ facet_id: 'turning_radius_m', op: 'lte', value: 10.5, label_da: 'Lille venderadius' }),
  },
  {
    key: 'no_stop_trip',
    label_da: 'Længste tur uden ladestop (vinter)',
    defaultImportance: 'preference',
    build: (a) => (a.no_stop_trip === true && num(a.longest_trip_km) ? { facet_id: 'range_winter_km', op: 'gte', value: num(a.longest_trip_km)!, label_da: `Vinterrækkevidde mindst ${a.longest_trip_km} km` } : null),
  },
  {
    key: 'fast_charge',
    label_da: 'Hurtig hurtigopladning (10–80 %)',
    defaultImportance: 'preference',
    build: () => ({ facet_id: 'dc_10_80_min', op: 'lte', value: 30, label_da: '10–80 % på højst 30 min.' }),
  },
  {
    key: 'winter_range',
    label_da: 'God vinterrækkevidde',
    defaultImportance: 'preference',
    build: () => ({ facet_id: 'range_winter_km', op: 'gte', value: 300, label_da: 'Vinterrækkevidde' }),
  },
  {
    key: 'ncap',
    label_da: 'Høj sikkerhedsvurdering (Euro NCAP)',
    defaultImportance: 'preference',
    build: () => ({ facet_id: 'euroncap_stars', op: 'gte', value: 5, label_da: '5 Euro NCAP-stjerner' }),
  },
  {
    key: 'rear_space',
    label_da: 'Plads til høje bagsædepassagerer',
    defaultImportance: 'preference',
    build: () => ({ facet_id: 'rear_legroom_mm', op: 'gte', value: 900, label_da: 'Benplads bagi' }),
  },
  {
    key: 'efficiency',
    label_da: 'Lavt forbrug',
    defaultImportance: 'preference',
    build: () => ({ facet_id: 'consumption_mixed', op: 'lte', value: 17, label_da: 'Lavt blandet forbrug' }),
  },
];

/** Udled krav/præferencer fra profilens svar og viste vigtighedsvalg. Lempede krav bliver præferencer. */
export function deriveWishes(p: Profile): { hard: Wish[]; prefs: Wish[] } {
  const hard: Wish[] = [];
  const prefs: Wish[] = [];
  if (p.budget.max_price_dkk) {
    const budget: Wish = { facet_id: 'price_dkk', op: 'lte', value: p.budget.max_price_dkk, label_da: `Højst ${p.budget.max_price_dkk.toLocaleString('da-DK')} kr.`, key: 'price_dkk', importance: 'requirement' };
    if (p.relaxed.includes('price_dkk')) prefs.push({ ...budget, importance: 'preference' });
    else hard.push(budget);
  }
  for (const def of WISH_DEFS) {
    const built = def.build(p.answers);
    if (!built) continue;
    const imp = (p.answers[`imp_${def.key}`] as Importance | undefined) ?? def.defaultImportance;
    if (imp === 'none') continue;
    const wish: Wish = { ...built, key: def.key, importance: imp };
    if (imp === 'requirement' && !p.relaxed.includes(def.key)) hard.push(wish);
    else prefs.push({ ...wish, importance: 'preference' });
  }
  return { hard, prefs };
}
