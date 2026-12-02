import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseChangelog } from '../src/lib/changelog';
import pkg from '../package.json';

describe('parseChangelog', () => {
  const md = '# Log\n\nIntro.\n\n## 1.1.0 – 2026-12-03\n\n- **Ny:** `kode` og [link](https://x)\n- Uden etiket\n\n## 1.0.0 – 2026-12-01\n\nFørste version.\n\n- **Katalog:** data\n';
  it('læser version, dato, indledning og punkter', () => {
    const r = parseChangelog(md);
    expect(r.map((x) => x.version)).toEqual(['1.1.0', '1.0.0']);
    expect(r[0].date).toBe('2026-12-03');
    expect(r[0].items).toEqual([{ label: 'Ny', text: 'kode og link' }, { label: '', text: 'Uden etiket' }]);
    expect(r[1].intro).toBe('Første version.');
  });
  it('nyeste version i CHANGELOG.md svarer til package.json', () => {
    expect(parseChangelog(readFileSync('CHANGELOG.md', 'utf8'))[0].version).toBe(pkg.version);
  });
});
