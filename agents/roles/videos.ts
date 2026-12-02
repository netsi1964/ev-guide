// Videoagent: finder YouTube-videoer (anmeldelser og rækkevidde-/vintertests) med websøgning.
// Linkene tages direkte fra søgemaskinens resultater (ikke fra modellens tekst), og scripts/import-videos.py
// kontrollerer bagefter via YouTubes oEmbed, at videoen findes og har modellens navn i titlen.
import { requireModel } from '../config';
import { searchWeb, type Budget } from '../lib/llm';

export interface VideoCandidate { key: string; url: string; kind: 'review' | 'test'; lang?: string }

const QUERIES: { q: (name: string) => string; kind: 'review' | 'test'; lang?: string }[] = [
  { q: (n) => `${n} anmeldelse site:youtube.com`, kind: 'review', lang: 'da' },
  { q: (n) => `${n} review site:youtube.com`, kind: 'review' },
  { q: (n) => `${n} range test winter site:youtube.com`, kind: 'test' },
];

export async function findVideos(models: { key: string; brand: string; model: string }[], budget: Budget): Promise<VideoCandidate[]> {
  const model = requireModel('collector');
  const out: VideoCandidate[] = [];
  for (const m of models) {
    for (const s of QUERIES) {
      if (budget.exhausted) return out;
      const hits = await searchWeb(s.q(`${m.brand} ${m.model}`), model, budget);
      for (const h of hits.filter((h) => /youtube\.com\/watch\?v=|youtu\.be\//.test(h.url)).slice(0, 3)) {
        // Sproget kendes kun som et gæt ud fra søgningen; kontrollen bruger titlen, ikke sproget.
        out.push({ key: m.key, url: h.url, kind: s.kind, ...(s.lang && /anmeld|test|prøve|dansk/i.test(h.title) ? { lang: s.lang } : {}) });
      }
    }
  }
  return out;
}
