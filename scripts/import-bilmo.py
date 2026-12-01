#!/usr/bin/env python3
"""Lægger et uddrag fra prisportalen bilmo.dk (data/bilmo/<dato>.json) ind i kataloget.

Brug:  python3 -I scripts/import-bilmo.py data/bilmo/2026-12-01.json

Regler:
- Priserne er bilmo.dk's «pris fra, inkl. levering» og registreres med kildetypen «aggregator», så appen viser dem
  som uofficielle. Importørens egne priser går altid forud (se CatalogIndex.offer).
- Kun nyt: findes familien, tilføjes kun varianter med nye id'er; eksisterende data røres aldrig.
- Pr. variant: pris, WLTP-rækkevidde og (netto-)batteri. Forbrug, ladeeffekt, ladetid, AC og trækvægt står kun for
  den fremhævede variant og registreres kun dér. Bagagerum gælder modellen (model_level).
- Trækvægt udelades, når bilmo.dk opgiver to forskellige tal.
- Drivlinje: kun når navnet siger det (AWD, 4MATIC, quattro …), eller når varianten har samme effekt som den
  fremhævede variant uden firehjulstræk-markør (samme motor). Ellers «unknown».
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FAM = ROOT / 'data' / 'families'
T = '2026-12-01T12:00:00Z'

AWD = re.compile(r'\b(awd|4wd|4matic\+?|quattro|4x4|all4|dual motor|twin motor|firehjulstræk)\b', re.I)
# Porsche betegner firehjulstræk med «4»/«4S» i navnet (Taycan 4, Macan 4S).
PORSCHE_AWD = re.compile(r'(^|\s)4S?(\s|$)')
RWD = re.compile(r'\b(rwd|baghjulstræk)\b', re.I)
FWD = re.compile(r'\b(fwd|forhjulstræk)\b', re.I)
DRIVE = {'Forhjulstræk': 'fwd', 'Baghjulstræk': 'rwd', 'Firehjulstræk': 'awd'}
BRAND_KEY = {'Mercedes-Benz': 'mercedes'}


def slug(s: str) -> str:
    s = s.replace('ø', 'o').replace('Ø', 'O').replace('æ', 'ae').replace('Æ', 'AE').replace('å', 'aa').replace('Å', 'AA')
    s = unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'-+', '-', re.sub(r'[^a-z0-9]+', '-', s.lower())).strip('-')


def num(kwh: str):
    v = float(kwh.replace(',', '.'))
    return int(v) if v.is_integer() else v


def drivetrain(name: str, hk: int, featured_hk, featured_drive, any_awd: bool, brand: str = '') -> str:
    if AWD.search(name) or (brand == 'Porsche' and PORSCHE_AWD.search(name)):
        return 'awd'
    if RWD.search(name):
        return 'rwd'
    if FWD.search(name):
        return 'fwd'
    fd = DRIVE.get(featured_drive or '')
    if fd == 'awd' and not any_awd:
        return 'awd'  # alle varianter uden markør på en model, hvor den fremhævede er firehjulstrukket
    if fd in ('fwd', 'rwd') and hk == featured_hk:
        return fd  # samme effekt som den fremhævede variant uden firehjulstræk-markør: samme motor
    return 'unknown'


def main() -> None:
    data = json.loads(Path(sys.argv[1]).read_text())
    sources = json.loads((ROOT / 'data' / 'sources.json').read_text())
    have_src = {s['source_id'] for s in sources}
    report = []
    for brand, pages in data['brands'].items():
        for p in pages:
            model, my = p['model'], p['my']
            family = slug(f"{BRAND_KEY.get(brand, brand)}-{model}")
            src = f'src-bilmo-{family}'
            path = FAM / f'{family}.json'
            fam = json.loads(path.read_text()) if path.exists() else {'family': family, 'variants': [], 'offers': [], 'observations': []}
            have_v = {v['variant_id'] for v in fam['variants']}
            f_name, cons, dc, t, ac, trunk, down, tow, tow_conflict, f_drive = p['f']
            featured_hk = next((v[2] for v in p['v'] if v[0] == f_name), None)
            any_awd = any(AWD.search(v[0]) or (brand == 'Porsche' and PORSCHE_AWD.search(v[0])) for v in p['v'])
            added = 0
            for name, price, hk, km, kwh, kind in p['v']:
                vid = f'{family}-{slug(name)}'
                if vid in have_v:
                    continue
                trim = name + ('' if 'kwh' in name.lower() else f' {kwh} kWh') + ('' if re.search(r'\bhk\b', name) else f' {hk} hk')
                fam['variants'].append({
                    'variant_id': vid, 'market': 'DK', 'brand': brand, 'model': model, 'generation': 'Nuværende',
                    'model_year': my, 'trim': trim, 'battery_key': f"{kwh.replace(',', '.')}kwh-{kind}",
                    'drivetrain': drivetrain(name, hk, featured_hk, f_drive, any_awd, brand),
                    'order_status': 'orderable', 'predecessor_id': None, 'status': 'active',
                })
                fam['offers'].append({
                    'offer_id': f'{vid}-bilmo', 'variant_id': vid, 'kind': 'list', 'price_dkk': price, 'delivery_dkk': 0,
                    'conditions': f'Vejledende «pris fra», inkl. levering, ifølge prisportalen bilmo.dk (modelår {my}); ingen prisdato. Ikke fra importøren.',
                    'option_ids': [], 'valid_from': None, 'valid_until': None, 'source_id': src, 'checked_at': T,
                })

                def ob(facet, value, unit, app='exact', ctx=None):
                    if value is None:
                        return
                    fam['observations'].append({
                        'variant_id': vid, 'facet_id': facet, 'value': value, 'unit': unit, 'evidence_kind': 'factory',
                        'source_id': src, 'checked_at': T, 'tested_at': None, 'context': ctx or {},
                        'applicability': app, 'missing_reason': None,
                    })

                ob('range_wltp_km', km, 'km', ctx={'method': 'WLTP'})
                if kind == 'netto':
                    ob('usable_kwh', num(kwh), 'kWh')
                ob('trunk_l', trunk, 'l', 'model_level')
                ob('trunk_seats_down_l', down, 'l', 'model_level')
                if name == f_name:
                    ob('consumption_mixed', cons, 'kWh/100 km', ctx={'method': 'WLTP'})
                    ob('dc_peak_kw', dc, 'kW')
                    ob('dc_10_80_min', t, 'min')
                    ob('ac_kw', ac, 'kW')
                    if not tow_conflict:
                        ob('tow_braked_kg', tow, 'kg')
                added += 1
            if not added:
                report.append(f'{family}: intet nyt')
                continue
            if src not in have_src:
                sources.append({
                    'source_id': src, 'url': p['url'], 'publisher': 'bilmo.dk', 'kind': 'aggregator', 'reuse_status': 'link_only',
                    'verified_on': T[:10],
                    'scope': f'Dansk prisportal (ikke importøren): «pris fra, inkl. levering», WLTP-rækkevidde, effekt og batteri pr. variant for {brand} {model} (modelår {my}); forbrug, ladning og trækvægt kun for den fremhævede variant. Ingen prisdato.',
                })
                have_src.add(src)
            path.write_text(json.dumps(fam, ensure_ascii=False, indent=2) + '\n')
            report.append(f'{family}: {added} nye varianter')
    sources.sort(key=lambda s: s['source_id'])
    (ROOT / 'data' / 'sources.json').write_text(json.dumps(sources, ensure_ascii=False, indent=2) + '\n')
    print('\n'.join(report))


if __name__ == '__main__':
    main()
