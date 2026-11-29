import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CatalogIndex } from '../src/lib/catalog';
import { recommend } from '../src/lib/recommend';
import { defaultProfile } from '../src/lib/profile';
import { load, validate } from '../scripts/build-catalog';
import type { Catalog } from '../src/lib/types';

import { join } from 'node:path';
const base = load(join(__dirname, 'fixtures', 'demo')) as unknown as Catalog;
const idx = new CatalogIndex({ ...base, catalog_version: 't', generated_at: '', demo: true });
const today = '2026-11-29';

describe('kataloget', () => {
  it('validerer', () => expect(validate(base)).toEqual([]));
  it('udgået variant bevarer id', () => expect(idx.variant('demo-familie-50-old')?.status).toBe('discontinued'));
});

describe('anbefaling', () => {
  it('er deterministisk', () => {
    const p = defaultProfile();
    p.answers = { seats: 5, isofix: 2, imp_fast_charge: 'preference' };
    expect(JSON.stringify(recommend(idx, p, today))).toBe(JSON.stringify(recommend(idx, p, today)));
  });
  it('ukendt værdi bekræfter aldrig et krav', () => {
    const p = defaultProfile();
    p.answers = { isofix: 2 };
    const r = recommend(idx, p, today);
    expect(r.eligible.map((c) => c.variant_id)).not.toContain('demo-familie-80');
    expect(r.undocumented_only.map((c) => c.variant_id)).toContain('demo-familie-80');
  });
  it('krav der fejler udelukker bilen', () => {
    const p = defaultProfile();
    p.answers = { seats: 7 };
    const r = recommend(idx, p, today);
    expect(r.eligible.map((c) => c.variant_id)).toEqual(['demo-suv-90']);
  });
  it('udgåede varianter anbefales ikke', () => {
    const r = recommend(idx, defaultProfile(), today);
    expect(r.eligible.map((c) => c.variant_id)).not.toContain('demo-familie-50-old');
  });
  it('foreslår lempelse ved nul resultater, uden at anvende den', () => {
    const p = defaultProfile();
    p.answers = { seats: 7, tow_kg: 3000 };
    const r = recommend(idx, p, today);
    expect(r.eligible).toHaveLength(0);
    expect(r.relaxations.length).toBeGreaterThan(0);
    const p2 = { ...p, relaxed: [r.relaxations[0].key] };
    expect(recommend(idx, p2, today).eligible.length).toBeGreaterThan(0);
  });
  it('budget udelukker dyre biler', () => {
    const p = defaultProfile();
    p.budget.max_price_dkk = 300000;
    const r = recommend(idx, p, today);
    expect(r.eligible.map((c) => c.variant_id)).toEqual(['demo-mini-40']);
  });
});
