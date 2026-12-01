import { describe, expect, it } from 'vitest';
import { CatalogIndex, formatObs } from '../src/lib/catalog';
import type { Catalog, Observation } from '../src/lib/types';

const obs = (facet_id: string, value: number, value_max: number | null): Observation =>
  ({ variant_id: 'v', facet_id, value, value_max, unit: null, evidence_kind: 'factory', source_id: 's', checked_at: '2026-12-01T00:00:00Z', tested_at: null, context: {}, applicability: 'exact', missing_reason: null }) as Observation;
const index = (o: Observation[]) =>
  new CatalogIndex({
    variants: [], images: [], offers: [], sources: [], observations: o,
    facets: [
      { facet_id: 'range_wltp_km', type: 'number', unit: 'km', direction: 'higher' },
      { facet_id: 'consumption_mixed', type: 'number', unit: 'kWh/100 km', direction: 'lower' },
    ],
  } as unknown as Catalog);

describe('intervaller', () => {
  const idx = index([obs('range_wltp_km', 523, 625), obs('consumption_mixed', 14.2, 15.9)]);
  it('bruger den forsigtige ende', () => {
    expect(idx.resolve('v', 'range_wltp_km')?.value).toBe(523);
    expect(idx.resolve('v', 'consumption_mixed')?.value).toBe(15.9);
  });
  it('vises som interval', () => {
    expect(formatObs(idx.resolve('v', 'range_wltp_km')!.obs, 'km')).toBe('523–625 km');
  });
  it('kan kun bekræfte et krav, når hele intervallet opfylder det', () => {
    const ev = (op: 'gte' | 'lte', facet_id: string, value: number) => idx.evaluate('v', { facet_id, op, value } as never, '2026-12-01').verdict;
    expect(ev('gte', 'range_wltp_km', 500)).toBe('pass');
    expect(ev('gte', 'range_wltp_km', 600)).toBe('unknown');
    expect(ev('gte', 'range_wltp_km', 700)).toBe('fail');
    expect(ev('lte', 'consumption_mixed', 16)).toBe('pass');
    expect(ev('lte', 'consumption_mixed', 15)).toBe('unknown');
    expect(ev('lte', 'consumption_mixed', 14)).toBe('fail');
  });
});

describe('værdier for hele modellen', () => {
  const o = { ...obs('trunk_l', 450, null), applicability: 'model_level' } as Observation;
  const idx = new CatalogIndex({ variants: [], images: [], offers: [], sources: [], observations: [o], facets: [{ facet_id: 'trunk_l', type: 'number', unit: 'l', direction: 'higher' }] } as unknown as Catalog);
  it('bekræfter kun et krav, når brugeren har valgt det', () => {
    const c = { facet_id: 'trunk_l', op: 'gte', value: 400 } as never;
    expect(idx.evaluate('v', c, '2026-12-01').verdict).toBe('unknown');
    expect(idx.evaluate('v', c, '2026-12-01', { modelLevel: true }).verdict).toBe('pass');
  });
});
