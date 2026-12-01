import { describe, expect, it } from 'vitest';
import { requiredNumbers, supportedBy, textHasNumber } from '../agents/lib/numbers';
import { parseFamilies } from '../scripts/lib/parse-families';

describe('agenternes talkontrol', () => {
  it('genkender danske og engelske talformater', () => {
    expect(textHasNumber('Core: 245.900,-', 245900)).toBe(true);
    expect(textHasNumber('Pris 245 900 kr.', 245900)).toBe(true);
    expect(textHasNumber('Price 245,900', 245900)).toBe(true);
    expect(textHasNumber('Forbrug 17,1 kWh', 17.1)).toBe(true);
    expect(textHasNumber('1.245.900 kr.', 245900)).toBe(false);
    expect(textHasNumber('337 km', 33)).toBe(false);
  });
  it('tillader pris inkl. levering og Wh/km', () => {
    expect(supportedBy('245.900,-', requiredNumbers('offer', { price_dkk: 240220, delivery_dkk: 5680 }))).toBe(true);
    expect(supportedBy('Wh/km: 171', requiredNumbers('observation', { facet_id: 'consumption_mixed', value: 17.1 }))).toBe(true);
  });
  it('kræver begge grænser i et interval', () => {
    const g = requiredNumbers('observation', { facet_id: 'range_wltp_km', value: 523, value_max: 625 });
    expect(supportedBy('WLTP 523–625 km', g)).toBe(true);
    expect(supportedBy('op til 625 km', g)).toBe(false);
  });
});

describe('tolkning af LLM-svar', () => {
  it('tager array, enkelt objekt og objekter i træk', () => {
    expect(parseFamilies('```json\n[{"family":"a"},{"family":"b"}]\n```').map((f) => f.family)).toEqual(['a', 'b']);
    expect(parseFamilies('{"family":"a"}\n\n{"family":"b"}').map((f) => f.family)).toEqual(['a', 'b']);
    expect(parseFamilies('Her er data: {"family":"a","x":"}"} og en rapport').map((f) => f.family)).toEqual(['a']);
  });
});
