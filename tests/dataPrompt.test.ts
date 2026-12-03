import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allBrands, fillDataPrompt, missingModels, norm } from '../src/lib/dataPrompt';
import type { Variant } from '../src/lib/types';

const root = join(import.meta.dirname, '..');
const template = readFileSync(join(root, 'prompts/data-collection-prompt.md'), 'utf8');
const v = (brand: string, model: string, trim: string) => ({ variant_id: norm(brand + model + trim), brand, model, trim, status: 'active' }) as Variant;
const variants = [v('Tesla', 'Model 3', 'Baghjulstræk'), v('Volkswagen', 'ID.3 Neo', 'Pure')];
const wanted = [
  { brand: 'Tesla', model: 'Model 3', priority: 1 },
  { brand: 'Tesla', model: 'Model Y', priority: 1 },
  { brand: 'Volkswagen', model: 'ID. Buzz', priority: 2 },
  { brand: 'Volkswagen', model: 'ID 3 neo', priority: 2 },
];

describe('dataindsamlingsprompt', () => {
  it('finder kun modeller uden varianter, uafhængigt af tegn og store bogstaver', () => {
    expect(missingModels(wanted, variants).map((w) => w.model)).toEqual(['Model Y', 'ID. Buzz']);
  });
  it('samler mærker fra katalog og kandidatliste', () => {
    expect(allBrands([...wanted, { brand: 'Škoda', model: 'X', priority: 2 }], variants)).toEqual(['Škoda', 'Tesla', 'Volkswagen']);
  });
  it('udfylder alle pladsholdere og fjerner vejledningen', () => {
    const p = fillDataPrompt(template, 'Tesla', '2026-12-01', wanted, variants);
    expect(p).not.toMatch(/\{(BRAND|TODAY|MISSING|COVERED)\}/);
    expect(p).not.toContain('Copy everything below the line');
    expect(p).toContain('- Tesla Model Y (high priority)');
    expect(p).toContain('- Model 3: Baghjulstræk');
    expect(p).toContain('2026-12-01T12:00:00Z');
  });
  it('kandidatlisten er gyldig', () => {
    const w = JSON.parse(readFileSync(join(root, 'data/wanted-models.json'), 'utf8')).models;
    const keys = w.map((x: { brand: string; model: string }) => norm(x.brand) + '|' + norm(x.model));
    expect(new Set(keys).size).toBe(keys.length);
    for (const x of w) expect([1, 2]).toContain(x.priority);
  });
});

describe('kandidatstatus og fravalgte modeller', () => {
  const tpl = '---\nname: t\n---\nM:\n{MISSING}\nX:\n{EXCLUDED}\nC:\n{COVERED}';
  const wanted = [
    { brand: 'Xpeng', model: 'L05', priority: 2, status: 'upcoming' as const, expected_launch: '2027-01-08' },
    { brand: 'Xpeng', model: 'P7+', priority: 2 },
  ];
  const excluded = [{ brand: 'Xpeng', model: 'X9', reason: 'Ikke planlagt til Danmark', source_url: 'https://example.test/x9', verified_on: '2026-12-03' }];
  it('markerer kommende modeller og lister fravalgte', () => {
    const out = fillDataPrompt(tpl, 'Xpeng', '2026-12-03', wanted, [], excluded);
    expect(out).toContain('Xpeng L05 – UPCOMING');
    expect(out).toContain('no variants until a Danish price exists');
    expect(out).toContain('- Xpeng P7+\n');
    expect(out).toContain('Xpeng X9: Ikke planlagt til Danmark');
  });
  it('skriver «None» uden fravalgte', () => {
    expect(fillDataPrompt(tpl, 'Xpeng', '2026-12-03', wanted, [])).toContain('- None.');
  });
});
