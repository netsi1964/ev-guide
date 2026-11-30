import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CatalogIndex } from '../src/lib/catalog';
import { chatGptUrl, comparePayload, fillComparePrompt } from '../src/lib/comparePrompt';
import { defaultProfile } from '../src/lib/profile';
import { load } from '../scripts/build-catalog';
import type { Catalog } from '../src/lib/types';

const base = load(join(__dirname, 'fixtures', 'demo')) as unknown as Catalog;
const idx = new CatalogIndex({ ...base, catalog_version: 't', generated_at: '', demo: true });
const template = readFileSync(join(__dirname, '..', 'prompts', 'compare-prompt.md'), 'utf8');
const ids = base.variants.filter((v) => v.status === 'active').slice(0, 2).map((v) => v.variant_id);

describe('sammenligningsprompt', () => {
  const p = comparePayload(idx, ids, defaultProfile(), '2026-11-29');
  it('udfylder alle pladsholdere og fjerner kommentaren', () => {
    const s = fillComparePrompt(template, { catalogVersion: 't', today: '2026-11-29', cars: p.cars, sources: p.sources, profile: p.profile });
    expect(s).not.toMatch(/\{\{[A-Z_]+\}\}/);
    expect(s).not.toContain('<!--');
    expect(s).toContain('Danish');
    expect(JSON.parse(s.split('<cars>\n')[1].split('\n</cars>')[0])).toHaveLength(2);
  });
  it('sender ikke profilen uden samtykke', () => {
    const s = fillComparePrompt(template, { catalogVersion: 't', today: '2026-11-29', cars: p.cars, sources: p.sources, profile: null });
    expect(s.split('<profile>\n')[1].split('\n</profile>')[0].trim()).toBe('null');
  });
  it('fakta peger på kendte kildenøgler', () => {
    for (const c of p.cars) for (const f of Object.values(c.facts)) expect(p.sources).toHaveProperty(f[2]);
  });
  it('bygger en ChatGPT-URL', () => expect(chatGptUrl('a b')).toBe('https://chatgpt.com/?q=a%20b'));
});
