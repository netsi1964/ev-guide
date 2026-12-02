// Datamodel jf. PRD-SEC-005

export type EvidenceKind = 'factory' | 'independent' | 'estimate' | 'demo';
export type Applicability = 'exact' | 'equivalent' | 'model_level' | 'unknown';
export type MissingReason = 'not_published' | 'not_tested' | 'not_applicable' | 'source_unavailable' | null;
export type OrderStatus = 'orderable' | 'sold_out' | 'announced' | 'discontinued' | 'unknown';
export type Drivetrain = 'fwd' | 'rwd' | 'awd' | 'unknown';

export interface Variant {
  variant_id: string;
  market: 'DK';
  brand: string;
  model: string;
  generation: string;
  model_year: number | null;
  trim: string;
  battery_key: string;
  drivetrain: Drivetrain;
  order_status: OrderStatus;
  predecessor_id: string | null;
  status: 'active' | 'discontinued';
}

export interface Offer {
  offer_id: string;
  variant_id: string;
  kind: 'list' | 'campaign' | 'campaign_financing';
  price_dkk: number;
  delivery_dkk: number | null;
  conditions: string | null;
  option_ids: string[];
  valid_from: string | null;
  valid_until: string | null;
  source_id: string;
  checked_at: string;
}

export type FacetType = 'number' | 'boolean' | 'enum' | 'string';

export interface Facet {
  facet_id: string;
  type: FacetType;
  unit: string | null;
  group: string;
  label_da: string;
  definition_da: string;
  practical_da: string;
  comparability_rules: string;
  filterable: boolean;
  prominent?: boolean;
  /** Retning for scoring: højere er bedre / lavere er bedre */
  direction?: 'higher' | 'lower';
  /** Begrundede tærskler til deterministisk scoring (score 0 ved `min`, 1 ved `best`) */
  thresholds?: { min: number; best: number; rationale: string };
}

export interface Observation {
  variant_id: string;
  facet_id: string;
  value: number | string | boolean | null;
  /** Øvre grænse, når kilden kun oplyser et interval (fx WLTP 523–625 km). `value` er så den nedre grænse. */
  value_max?: number | null;
  unit: string | null;
  evidence_kind: EvidenceKind;
  source_id: string;
  checked_at: string;
  tested_at: string | null;
  context: Record<string, string | number | boolean>;
  applicability: Applicability;
  missing_reason: MissingReason;
}

export interface Source {
  source_id: string;
  url: string;
  publisher: string;
  kind: 'importer_price_list' | 'importer_spec' | 'independent_test' | 'authority' | 'editorial' | 'aggregator' | 'demo';
  reuse_status: 'link_only' | 'licensed' | 'own_measurement' | 'demo';
  verified_on: string;
  scope: string;
}

export interface ImageRecord {
  image_id: string;
  variant_id?: string;
  model_key?: string;
  /** Lokal fil under public/ (fx eget foto). Ellers remote_url. */
  asset_path?: string;
  /** Billedet hos kilden (Wikimedia Commons-miniature); gemmes ikke i repo'et. */
  remote_url?: string;
  /** Lodret udsnit (0 = top, 1 = bund) når fotoet beskæres til 16:9. */
  focus_y?: number;
  view: 'front' | 'cabin' | 'rear_seat' | 'trunk';
  source_id: string;
  /** Licensnavn, fx «CC BY-SA 4.0». */
  rights: string;
  /** Fotograf/ophav som krævet af licensen. */
  attribution: string;
  alt_da: string;
  /** Mediets egen side (fx Wikimedia Commons-filside). */
  source_url?: string;
  license_url?: string;
  /** Sand når fotoet er på modelniveau og kan afvige fra den konkrete variant (PRD-FEAT-006). */
  illustrative?: boolean;
}

export interface Inspiration {
  inspiration_id: string;
  title_da: string;
  rationale_da: string;
  criteria: Criterion[];
}

export interface BrandInfo {
  brand: string;
  country: string;
  owner: string;
  owner_country: string;
}

export interface Video {
  model_key: string;
  video_id: string;
  title: string;
  channel: string;
  kind: 'review' | 'test';
  lang: string | null;
  checked_on: string;
}

export interface Coverage {
  brands_reviewed: string[];
  brands_missing_note: string;
  source_date: string;
  gaps: string[];
}

export interface Catalog {
  catalog_version: string;
  generated_at: string;
  demo: boolean;
  coverage: Coverage;
  variants: Variant[];
  offers: Offer[];
  facets: Facet[];
  observations: Observation[];
  sources: Source[];
  images: ImageRecord[];
  inspirations: Inspiration[];
  /** Udvalgte YouTube-videoer pr. model, kontrolleret via YouTubes oEmbed (titel og kanal). */
  videos?: Video[];
  /** Mærkets hjemland og ejer (redaktionelt, data/brands.json). */
  brands?: BrandInfo[];
}

// ---- Krav og profil ----

export type Op = 'gte' | 'lte' | 'eq' | 'true';
export interface Criterion {
  facet_id: string; // eller 'price_dkk'
  op: Op;
  value?: number | string | boolean;
  label_da?: string;
}

export type Importance = 'requirement' | 'preference' | 'none';

export interface Wish extends Criterion {
  key?: string;
  importance: Importance;
}

export interface UsageBlock {
  km_per_year: number | null;
  km_per_week: number | null;
  extra_trips_per_year: number | null;
  extra_trip_km: number | null;
  longest_trip_km: number | null;
}

export interface ChargingMix {
  home: number; // andele i %, summerer til 100
  work: number;
  public_ac: number;
  dc: number;
}

export interface Assumptions {
  price_kwh: { home: number; work: number; public_ac: number; dc: number };
  fossil_price_per_liter: number;
  residual_pct_ev: number; // % af anskaffelse ved horisonten
  insurance_per_year: number;
  service_per_year: number;
  tires_per_year: number;
  tax_per_year_ev: number;
  charge_efficiency: number; // batteri -> stik
  financing_net_cost: number; // kr. i alt over horisonten ved finansiering
  installation_dkk: number;
  subscription_per_month: number;
  scenario: 'low' | 'mid' | 'high';
}

export interface CurrentCar {
  fuel: 'petrol' | 'diesel' | 'hybrid' | 'ev';
  sale_value_today: number;
  residual_at_horizon: number;
  consumption: number; // l/100 km eller kWh/100 km
  tax_per_year: number;
  insurance_per_year: number;
  service_per_year: number;
  tires_per_year: number;
  remaining_financing_cost: number;
}

export interface Profile {
  schema_version: number;
  current_car: CurrentCar | null;
  first_time_buyer: boolean;
  current_usage: UsageBlock | null;
  expected_usage: UsageBlock;
  charging_mix: ChargingMix;
  budget: { max_price_dkk: number | null };
  hard_requirements: Wish[];
  preferences: Wish[];
  horizon_months: number;
  highway_share: number; // 0..1
  winter_share: number; // 0..1
  assumptions: Assumptions;
  answers: Record<string, string | number | boolean | null>;
  relaxed: string[]; // godkendte lempelser (facet_id)
}
