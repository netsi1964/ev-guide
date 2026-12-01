import type { Catalog, Criterion, Facet, ImageRecord, Observation, Offer, Source, Variant } from './types';
import { activeOffer } from './economics';

export const EVIDENCE_LABEL: Record<Observation['evidence_kind'], string> = {
  factory: 'Fabriksoplysning',
  independent: 'Uafhængig måling',
  estimate: 'Estimat',
  demo: 'Demodata',
};

const EVIDENCE_RANK: Record<Observation['evidence_kind'], number> = { independent: 0, factory: 1, estimate: 2, demo: 3 };
const APPLIC_RANK: Record<Observation['applicability'], number> = { exact: 0, equivalent: 1, model_level: 2, unknown: 3 };

export type Verdict = 'pass' | 'fail' | 'unknown';

export interface Resolved {
  value: number | string | boolean;
  obs: Observation;
}

/** Kildetyper, hvis priser regnes som officielle. */
export const OFFICIAL_PRICE_SOURCES = new Set(['importer_price_list', 'importer_spec', 'authority', 'demo']);

export class CatalogIndex {
  byVariant = new Map<string, Variant>();
  obsByKey = new Map<string, Observation[]>();
  offersByVariant = new Map<string, Offer[]>();
  facetById = new Map<string, Facet>();
  imagesByKey = new Map<string, ImageRecord[]>();
  sourceById = new Map<string, Source>();

  constructor(public catalog: Catalog) {
    for (const v of catalog.variants) this.byVariant.set(v.variant_id, v);
    for (const f of catalog.facets) this.facetById.set(f.facet_id, f);
    for (const s of catalog.sources) this.sourceById.set(s.source_id, s);
    for (const o of catalog.observations) {
      const k = `${o.variant_id}|${o.facet_id}`;
      const arr = this.obsByKey.get(k) ?? [];
      arr.push(o);
      this.obsByKey.set(k, arr);
    }
    for (const img of catalog.images ?? []) {
      const k = img.variant_id ? `v:${img.variant_id}` : `m:${img.model_key}`;
      const arr = this.imagesByKey.get(k) ?? [];
      arr.push(img);
      this.imagesByKey.set(k, arr);
    }
    for (const o of catalog.offers) {
      const arr = this.offersByVariant.get(o.variant_id) ?? [];
      arr.push(o);
      this.offersByVariant.set(o.variant_id, arr);
    }
  }

  variant(id: string) {
    return this.byVariant.get(id);
  }

  /** Foto til varianten: eget foto først, ellers modelniveau (mærket illustrativt). */
  image(variantId: string, view: ImageRecord['view'] = 'front'): ImageRecord | null {
    const v = this.byVariant.get(variantId);
    const own = this.imagesByKey.get(`v:${variantId}`)?.find((i) => i.view === view);
    if (own) return own;
    const model = v ? this.imagesByKey.get(`m:${modelKey(v)}`)?.find((i) => i.view === view) : undefined;
    return model ? { ...model, illustrative: model.illustrative ?? true } : null;
  }

  observations(variantId: string, facetId: string): Observation[] {
    return this.obsByKey.get(`${variantId}|${facetId}`) ?? [];
  }

  /**
   * Bedste observation. Til filtre (strict) kræves konkret variant (exact/equivalent) og en værdi;
   * modelniveau og ukendt applicability bekræfter aldrig et krav.
   */
  resolve(variantId: string, facetId: string, strict = true, contextKey?: [string, string | number | boolean]): Resolved | null {
    const list = this.observations(variantId, facetId)
      .filter((o) => o.value !== null)
      .filter((o) => !contextKey || o.context[contextKey[0]] === contextKey[1])
      .filter((o) => !strict || o.applicability === 'exact' || o.applicability === 'equivalent');
    if (!list.length) return null;
    list.sort(
      (a, b) =>
        APPLIC_RANK[a.applicability] - APPLIC_RANK[b.applicability] ||
        EVIDENCE_RANK[a.evidence_kind] - EVIDENCE_RANK[b.evidence_kind] ||
        a.source_id.localeCompare(b.source_id)
    );
    return { value: list[0].value as number | string | boolean, obs: list[0] };
  }

  /** Er prisen fra importøren/producenten (eller en myndighed) – ikke fra en prisportal, et medie eller en fanside? */
  officialOffer(o: Offer): boolean {
    return OFFICIAL_PRICE_SOURCES.has(this.sourceById.get(o.source_id)?.kind ?? '');
  }

  /** Gældende tilbud. Importørens egne priser går forud; andre kilders priser bruges kun, når importørens mangler. */
  offer(variantId: string, today: string, financed = false): Offer | null {
    const all = this.offersByVariant.get(variantId) ?? [];
    return activeOffer(all.filter((o) => this.officialOffer(o)), today, { financed }) ?? activeOffer(all, today, { financed });
  }

  /** Kontantpris inkl. levering, hvis kendt. `official` er falsk, når prisen er fra en anden kilde end importøren. */
  price(variantId: string, today: string, financed = false): { price: number; offer: Offer; delivery_known: boolean; official: boolean; publisher: string } | null {
    const o = this.offer(variantId, today, financed);
    if (!o) return null;
    return {
      price: o.price_dkk + (o.delivery_dkk ?? 0),
      offer: o,
      delivery_known: o.delivery_dkk != null,
      official: this.officialOffer(o),
      publisher: this.sourceById.get(o.source_id)?.publisher ?? o.source_id,
    };
  }

  evaluate(variantId: string, c: Criterion, today: string): { verdict: Verdict; value?: number | string | boolean } {
    let value: number | string | boolean | undefined;
    if (c.facet_id === 'price_dkk') {
      value = this.price(variantId, today)?.price;
    } else {
      value = this.resolve(variantId, c.facet_id)?.value;
    }
    if (value === undefined) return { verdict: 'unknown' };
    switch (c.op) {
      case 'gte':
        return { verdict: typeof value === 'number' && value >= Number(c.value) ? 'pass' : 'fail', value };
      case 'lte':
        return { verdict: typeof value === 'number' && value <= Number(c.value) ? 'pass' : 'fail', value };
      case 'eq':
        return { verdict: value === c.value ? 'pass' : 'fail', value };
      case 'true':
        return { verdict: value === true ? 'pass' : 'fail', value };
    }
  }
}

export function formatValue(v: number | string | boolean | null | undefined, unit: string | null | undefined): string {
  if (v === null || v === undefined) return 'Ukendt';
  if (typeof v === 'boolean') return v ? 'Ja' : 'Nej';
  if (typeof v === 'number') return `${v.toLocaleString('da-DK')}${unit ? ' ' + unit : ''}`;
  return String(v);
}

/** Stabil nøgle for en model, fx «Citroën ë-C3» → «citroen-e-c3». Bruges af billeder på modelniveau. */
export function modelKey(v: Pick<Variant, 'brand' | 'model'>): string {
  return `${v.brand} ${v.model}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function dkk(n: number): string {
  return `${Math.round(n).toLocaleString('da-DK')} kr.`;
}

const DRIVETRAIN_DA: Record<Variant['drivetrain'], string> = { fwd: 'forhjulstræk', rwd: 'baghjulstræk', awd: 'firhjulstræk', unknown: 'træk ukendt' };

export function drivetrainLabel(v: Pick<Variant, 'drivetrain'>): string {
  return DRIVETRAIN_DA[v.drivetrain];
}

export function batteryLabel(key: string): string {
  return key
    .replace(/^(\d+)[-.](\d+)kwh/i, '$1,$2 kWh')
    .replace(/^(\d+)kwh/i, '$1 kWh')
    .replace(/-netto$/, ' netto')
    .replace(/-brutto$/, ' brutto');
}

export function variantName(v: Variant): string {
  return `${v.brand} ${v.model} ${v.trim}`.trim();
}
