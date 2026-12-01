#!/usr/bin/env python3
"""Lægger antal sæder (og ISOFIX) fra bilmo.dk ind: python3 -I scripts/import-bilmo-seats.py data/bilmo/seats-<dato>.json

Sæder gælder modellen (applicability model_level) – undtagen varianter, hvis navn siger «6 sæder»/«6S»/«6 seats»,
som får 6 som exact. Kun varianter uden en sæde-/ISOFIX-værdi i forvejen får en ny. Kilden er bilmo.dk (aggregator).
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
T = '2026-12-01T12:00:00Z'
SIX = re.compile(r'\b6 ?(sæder|seats?|s|seat)\b|\(6 seats\)', re.I)


def slug(s):
    s = s.replace('ø', 'o').replace('æ', 'ae').replace('å', 'aa')
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', s.lower())).strip('-')


def main():
    rows = json.loads(Path(sys.argv[1]).read_text())['rows']
    want = {(b, m): (url, seats, iso, note) for b, m, url, seats, iso, note in rows}
    sources = json.loads((ROOT / 'data/sources.json').read_text())
    have_src = {s['source_id']: s for s in sources}
    added = 0
    for f in sorted((ROOT / 'data/families').glob('*.json')):
        fam = json.loads(f.read_text())
        changed = False
        have = {(o['variant_id'], o['facet_id']) for o in fam['observations'] if o['value'] is not None}
        for v in fam['variants']:
            hit = want.get((v['brand'], v['model']))
            if not hit or v['status'] != 'active':
                continue
            url, seats, iso, note = hit
            src = f"src-bilmo-{f.stem}"
            if src not in have_src:
                s = {'source_id': src, 'url': url, 'publisher': 'bilmo.dk', 'kind': 'aggregator', 'reuse_status': 'link_only', 'verified_on': T[:10],
                     'scope': f"Dansk prisportal (ikke importøren): modelside for {v['brand']} {v['model']} – antal sæder{' og ISOFIX' if iso else ''}."}
                sources.append(s)
                have_src[src] = s
            six = bool(SIX.search(v['trim']))
            for facet, value, app, ctx in [
                ('seats', 6 if six else seats, 'exact' if six else 'model_level', {'note': note} if note and not six else {}),
                ('isofix_count', iso, 'model_level', {}),
            ]:
                if value is None or (v['variant_id'], facet) in have:
                    continue
                fam['observations'].append({'variant_id': v['variant_id'], 'facet_id': facet, 'value': value, 'unit': 'stk.', 'evidence_kind': 'factory',
                                            'source_id': src, 'checked_at': T, 'tested_at': None, 'context': ctx, 'applicability': app, 'missing_reason': None})
                changed = True
                added += 1
        if changed:
            f.write_text(json.dumps(fam, ensure_ascii=False, indent=2) + '\n')
    sources.sort(key=lambda s: s['source_id'])
    (ROOT / 'data/sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    print(f'{added} observationer tilføjet')


if __name__ == '__main__':
    main()
