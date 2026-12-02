#!/usr/bin/env python3
"""Kontrollerer foreslåede YouTube-videoer og skriver de godkendte til data/videos.json.

Brug:  python3 -I scripts/import-videos.py kandidater.json [flere.json …]

Kandidater: [{"key": "<model_key>", "url": "https://www.youtube.com/watch?v=…", "kind": "review|test", "lang": "da|en|…"}]

Hver video slås op via YouTubes oEmbed (titel og kanal). Den godkendes kun, hvis
- videoen findes (oEmbed svarer),
- modellens navn står i titlen (fx «EV3», «Ioniq 5», «Polestar 2»), og
- titlen ikke passer bedre på en anden model fra samme mærke (fx «Seal U» for BYD Seal).
Højst 3 videoer pr. model. Eksisterende videoer i data/videos.json bevares.
"""
import json
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
UA = {'User-Agent': 'ev-guide-catalog/0.1 (video check; python urllib)'}
GENERIC = re.compile(r'\b(electric|elettrica|e-tech|ev|e-tron|bev)\b', re.I)
BRAND_ALIASES = {'Mercedes-Benz': ['mercedes', 'mercedesbenz', 'mercedesamg', 'amg'], 'Škoda': ['skoda'], 'Citroën': ['citroen'], 'Volkswagen': ['volkswagen', 'vw']}


def norm(s: str) -> str:
    s = unicodedata.normalize('NFD', s.replace('ø', 'o').replace('ë', 'e'))
    return re.sub(r'[^a-z0-9]', '', ''.join(c for c in s if not unicodedata.combining(c)).lower())


def video_id(url: str):
    m = re.search(r'(?:v=|youtu\.be/|/embed/)([A-Za-z0-9_-]{11})', url)
    return m.group(1) if m else None


def oembed(vid: str):
    q = urllib.parse.urlencode({'url': f'https://www.youtube.com/watch?v={vid}', 'format': 'json'})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(f'https://www.youtube.com/oembed?{q}', headers=UA), timeout=30) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403, 404):
                return None  # findes ikke, er privat eller må ikke indlejres
            time.sleep(5 * (attempt + 1))
        except Exception:
            time.sleep(5 * (attempt + 1))
    return None


def needles(brand: str, model: str) -> list[str]:
    core = norm(GENERIC.sub('', model)) or norm(model)
    out = []
    # Både det fulde navn («Audi e-tron GT») og navnet uden generiske ord («Audi Q4» for «Q4 e-tron»).
    for c in dict.fromkeys([norm(model), core]):
        out += [norm(brand) + c] + [a + c for a in BRAND_ALIASES.get(brand, [])]
    if len(norm(model)) >= 5 and re.search(r'[a-z]', norm(model)):
        out.append(norm(model))
    if len(core) >= 3 and re.search(r'[a-z]', core) and re.search(r'\d', core) or len(core) >= 5:
        out.append(core)  # fx «ev3», «ioniq5», «cyberster» kan stå uden mærke
    return out


def main() -> None:
    catalog = json.loads((ROOT / 'src/generated/catalog.json').read_text())
    models = {}
    for v in catalog['variants']:
        key = re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', f"{v['brand']} {v['model']}").encode('ascii', 'ignore').decode().lower()).strip('-')
        models[key] = (v['brand'], v['model'])
    path = ROOT / 'data/videos.json'
    videos = json.loads(path.read_text()) if path.exists() else []
    have = {v['video_id'] for v in videos}
    count = {}
    for v in videos:
        count[v['model_key']] = count.get(v['model_key'], 0) + 1
    report = []
    for f in sys.argv[1:]:
        for c in json.loads(Path(f).read_text()):
            key, vid = c.get('key'), video_id(c.get('url', ''))
            if key not in models or not vid or vid in have or count.get(key, 0) >= 3:
                continue
            brand, model = models[key]
            meta = oembed(vid)
            time.sleep(0.3)
            if not meta:
                report.append(f'✗ {key} {vid}: findes ikke eller kan ikke vises')
                continue
            title = norm(meta.get('title', ''))
            mine = needles(brand, model)
            others = [n for k, (b, m) in models.items() if b == brand and k != key for n in needles(b, m) if n not in mine]
            hit = max((n for n in mine if n in title), key=len, default=None)
            better = [n for n in others if n in title and hit and len(n) > len(hit) and hit in n]
            if not hit or better:
                report.append(f"✗ {key} {vid}: titlen passer ikke – «{meta.get('title')}»")
                continue
            videos.append({
                'model_key': key, 'video_id': vid, 'title': meta['title'], 'channel': meta.get('author_name', ''),
                'kind': c.get('kind') if c.get('kind') in ('review', 'test') else 'review', 'lang': c.get('lang') or None,
                'checked_on': date.today().isoformat(),
            })
            have.add(vid)
            count[key] = count.get(key, 0) + 1
            report.append(f"✓ {key}: {meta['title']} ({meta.get('author_name')})")
    videos.sort(key=lambda v: (v['model_key'], v['kind'] != 'review', v['video_id']))
    path.write_text(json.dumps(videos, ensure_ascii=False, indent=2) + '\n')
    print('\n'.join(report))
    print(f'{len(videos)} videoer i data/videos.json · {len(count)} modeller')


if __name__ == '__main__':
    main()
