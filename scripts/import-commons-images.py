#!/usr/bin/env python3
"""Registrerer udvalgte modelfotos fra Wikimedia Commons i data/images.json – uden at gemme billedfiler i repo'et.

Brug:  python3 -I scripts/import-commons-images.py scripts/commons-images.json

Inputfilen mapper model_key -> Commons-filnavn (redaktionelt valgt efter visuel kontrol af generationen).
Licens og fotograf læses fra Commons' API (extmetadata), så krediteringen altid følger kilden.
Kun frie licenser (CC BY, CC BY-SA, CC0, public domain) accepteres. Fotos gemmes som WebP 960 px
Fotoet vises direkte fra Commons (remote_url = Commons' miniature i 960 px); Artifact-buildet henter dem ved
byggetid. Fotos mærkes illustrative (modelniveau, PRD-FEAT-006). «focus_y» (0–1) styrer det lodrette udsnit.
"""
import io
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
UA = {'User-Agent': 'ev-guide-catalog/0.1 (image licensing import; python urllib)'}
FREE = re.compile(r'^(CC BY(-SA)? [0-9.]+|CC0( 1\.0)?|Public domain)$')
SOURCE_ID = 'src-wikimedia-commons'


def get(url: str) -> bytes:
    for attempt in range(6):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
            time.sleep(1.0)
            return data
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(10 * (attempt + 1))
    raise RuntimeError(f'Commons svarer 429 for {url}')


def clean(html: str) -> str:
    text = re.sub(r'<[^>]+>', '', html)
    return re.sub(r'\s+', ' ', text).strip()


def main() -> None:
    picks: dict = json.loads(Path(sys.argv[1]).read_text())
    records = []
    for key, spec in sorted(picks.items()):
        title = 'File:' + spec['file'].removeprefix('File:')
        q = urllib.parse.urlencode(dict(action='query', format='json', titles=title, prop='imageinfo',
                                        iiprop='url|extmetadata', iiurlwidth=960))
        page = next(iter(json.loads(get('https://commons.wikimedia.org/w/api.php?' + q))['query']['pages'].values()))
        if 'imageinfo' not in page:
            sys.exit(f'{key}: filen {title} findes ikke på Commons')
        info = page['imageinfo'][0]
        md = info['extmetadata']
        rights = md.get('LicenseShortName', {}).get('value', '').strip()
        if rights.lower() == 'public domain':
            rights = 'Public domain'
        if not FREE.match(rights):
            sys.exit(f'{key}: licensen «{rights}» er ikke godkendt')
        artist = clean(md.get('Artist', {}).get('value', '')) or 'Ukendt fotograf'
        records.append({
            'image_id': f'img-{key}-front',
            'model_key': key,
            'remote_url': info['thumburl'].split('?')[0],  # uden sporingsparametre
            **({'focus_y': float(spec['focus_y'])} if 'focus_y' in spec else {}),
            'view': 'front',
            'source_id': SOURCE_ID,
            'rights': rights,
            'attribution': artist,
            'alt_da': spec['alt_da'],
            'source_url': info['descriptionurl'],
            'license_url': md.get('LicenseUrl', {}).get('value', ''),
            'illustrative': True,
        })
        print(f'{key}: {rights} · {artist}', flush=True)
    (ROOT / 'data' / 'images.json').write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(records)} billeder skrevet til data/images.json')


if __name__ == '__main__':
    main()
