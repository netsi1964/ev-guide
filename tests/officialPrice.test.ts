import { describe, expect, it } from 'vitest';
import { CatalogIndex } from '../src/lib/catalog';
import type { Catalog, Offer } from '../src/lib/types';

const offer = (id: string, price: number, source_id: string): Offer =>
  ({ offer_id: id, variant_id: 'v', kind: 'list', price_dkk: price, delivery_dkk: 0, conditions: null, option_ids: [], valid_from: null, valid_until: null, source_id, checked_at: '2026-12-01T00:00:00Z' }) as Offer;
const index = (offers: Offer[]) =>
  new CatalogIndex({
    variants: [], facets: [], observations: [], images: [], offers,
    sources: [
      { source_id: 'imp', publisher: 'Importør', kind: 'importer_price_list' },
      { source_id: 'agg', publisher: 'elbiil.dk', kind: 'aggregator' },
    ],
  } as unknown as Catalog);

describe('officielle og uofficielle priser', () => {
  it('foretrækker importørens pris, også når en anden kilde er billigere', () => {
    const p = index([offer('a', 300000, 'imp'), offer('b', 290000, 'agg')]).price('v', '2026-12-01');
    expect(p).toMatchObject({ price: 300000, official: true, publisher: 'Importør' });
  });
  it('bruger en anden kildes pris, når importørens mangler, og markerer den', () => {
    const p = index([offer('b', 290000, 'agg')]).price('v', '2026-12-01');
    expect(p).toMatchObject({ price: 290000, official: false, publisher: 'elbiil.dk' });
  });
});
