<script lang="ts">
  import PlayCircle from '@lucide/svelte/icons/circle-play';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import { Badge } from '$lib/components/ui/badge';
  import { idx } from '../lib/state.svelte';
  import { modelKey } from '../lib/catalog';

  // Udvalgte videoer (kontrolleret via YouTubes oEmbed: findes og har modellens navn i titlen) og søgelinks som
  // inspiration. Indholdet i videoerne er ikke kontrolleret af Elbil-guiden.
  let { brand, model }: { brand: string; model: string } = $props();
  const name = $derived(`${brand} ${model}`);
  const videos = $derived((idx.catalog.videos ?? []).filter((v) => v.model_key === modelKey({ brand, model })));
  const LANG: Record<string, string> = { da: 'dansk', en: 'engelsk', no: 'norsk', sv: 'svensk', de: 'tysk' };
  const searches = $derived([
    { label: 'Danske anmeldelser', q: `${name} anmeldelse` },
    { label: 'Prøvekørsel og review', q: `${name} review` },
    { label: 'Rækkevidde- og vintertest', q: `${name} range test winter` },
  ]);
  const url = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
</script>

<section aria-labelledby="video-h" class="rounded-lg border bg-card p-6 max-sm:p-4">
  <h2 id="video-h" class="m-0 flex items-center gap-2 text-base font-semibold"><PlayCircle class="size-5 text-primary" aria-hidden="true" /> Se {name} i video</h2>
  {#if videos.length}
    <ul class="mt-3 mb-0 grid list-none gap-2 p-0">
      {#each videos as v (v.video_id)}
        <li>
          <a href="https://www.youtube.com/watch?v={v.video_id}" target="_blank" rel="noopener noreferrer" class="flex min-h-11 flex-col gap-1 rounded-md border bg-surface-low px-3 py-2 text-foreground no-underline hover:border-primary">
            <span class="text-sm leading-5 font-semibold">{v.title}</span>
            <span class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {v.channel}{#if v.lang && LANG[v.lang]} · {LANG[v.lang]}{/if}
              <Badge variant={v.kind === 'test' ? 'info' : 'outline'}>{v.kind === 'test' ? 'Test' : 'Anmeldelse'}</Badge>
            </span>
          </a>
        </li>
      {/each}
    </ul>
    <h3 class="mt-4 mb-0 text-sm font-semibold">Søg selv på YouTube</h3>
  {/if}
  <ul class="mt-2 mb-2 grid list-none gap-1 p-0">
    {#each searches as s}
      <li><a href={url(s.q)} target="_blank" rel="noopener noreferrer" class="inline-flex min-h-11 items-center gap-2 font-semibold">{s.label} <ExternalLink class="size-3.5" aria-hidden="true" /></a></li>
    {/each}
  </ul>
  <p class="m-0 text-xs text-muted-foreground">Videoerne er ikke lavet eller kontrolleret af Elbil-guiden{videos.length ? ' – vi har kun tjekket, at de findes og handler om modellen' : ''}. Tal i dem kan gælde en anden variant eller et andet marked.</p>
</section>
