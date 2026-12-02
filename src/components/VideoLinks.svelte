<script lang="ts">
  import Play from '@lucide/svelte/icons/play';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { idx } from '../lib/state.svelte';
  import { modelKey } from '../lib/catalog';

  // Udvalgte videoer (kontrolleret via YouTubes oEmbed: findes og har modellens navn i titlen) og søgelinks som
  // inspiration. Indholdet i videoerne er ikke kontrolleret af Elbil-guiden.
  //
  // Afspilleren indlæses først, når man trykker afspil (youtube-nocookie.com), så YouTube ikke sætter cookies eller
  // henter noget, før brugeren selv vælger det. Artifact-buildet tillader ingen eksterne værter – heller ikke
  // iframes og miniaturer – så dér åbnes videoerne på YouTube i stedet.
  const EMBED = import.meta.env.MODE !== 'artifact';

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
  const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`;

  let selectedId = $state<string | null>(null);
  let playing = $state(false);
  const selected = $derived(videos.find((v) => v.video_id === selectedId) ?? videos[0]);
  function choose(id: string) {
    selectedId = id;
    playing = EMBED;
  }
</script>

<div class="grid gap-6">
  {#if selected}
    <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <figure class="m-0 grid gap-3">
        <div class="relative aspect-video overflow-hidden rounded-lg border bg-foreground/90">
          {#if EMBED && playing}
            <iframe
              class="absolute inset-0 size-full border-0"
              src="https://www.youtube-nocookie.com/embed/{selected.video_id}?autoplay=1&rel=0"
              title={selected.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowfullscreen
              referrerpolicy="strict-origin-when-cross-origin"
            ></iframe>
          {:else}
            {#if EMBED}<img src="https://i.ytimg.com/vi/{selected.video_id}/hqdefault.jpg" alt="" class="absolute inset-0 size-full object-cover opacity-80" loading="lazy" />{/if}
            <div class="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-gradient-to-t from-black/70 via-black/20 to-transparent p-4 text-center text-white">
              {#if EMBED}
                <Button size="lg" onclick={() => (playing = true)} aria-label="Afspil video: {selected.title}"><Play aria-hidden="true" /> Afspil video</Button>
                <span class="max-w-[42ch] text-xs text-white/80">Videoen indlæses fra YouTube, når du trykker afspil.</span>
              {:else}
                <Button size="lg" href={watch(selected.video_id)} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" /> Se på YouTube</Button>
                <span class="max-w-[42ch] text-xs text-white/80">Videoer kan ikke afspilles inde i denne version af guiden.</span>
              {/if}
            </div>
          {/if}
        </div>
        <figcaption class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          <span class="font-semibold">{selected.title}</span>
          <span class="text-muted-foreground">{selected.channel}{#if selected.lang && LANG[selected.lang]} · {LANG[selected.lang]}{/if}</span>
          <a href={watch(selected.video_id)} target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-semibold">Åbn på YouTube <ExternalLink class="size-3" aria-hidden="true" /></a>
        </figcaption>
      </figure>

      <div class="grid gap-2">
        <h3 class="m-0 text-sm font-semibold">Udvalgte videoer ({videos.length})</h3>
        <ul class="m-0 grid list-none gap-2 p-0">
          {#each videos as v (v.video_id)}
            {@const current = v.video_id === selected.video_id}
            <li>
              <button
                type="button"
                onclick={() => choose(v.video_id)}
                aria-current={current ? 'true' : undefined}
                class="flex min-h-11 w-full cursor-pointer gap-3 rounded-md border bg-card p-2 text-left text-foreground transition-colors hover:border-primary aria-[current]:border-primary aria-[current]:bg-surface-low"
              >
                {#if EMBED}<img src="https://i.ytimg.com/vi/{v.video_id}/mqdefault.jpg" alt="" class="aspect-video w-28 shrink-0 rounded-sm object-cover" loading="lazy" />{/if}
                <span class="grid min-w-0 content-start gap-1">
                  <span class="line-clamp-2 text-sm leading-5 font-semibold">{v.title}</span>
                  <span class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {v.channel}
                    <Badge variant={v.kind === 'test' ? 'info' : 'outline'}>{v.kind === 'test' ? 'Test' : 'Anmeldelse'}</Badge>
                  </span>
                </span>
              </button>
            </li>
          {/each}
        </ul>
      </div>
    </div>
  {:else}
    <p class="m-0 text-muted-foreground">Vi har endnu ikke udvalgt videoer om {name}. Søg selv på YouTube herunder.</p>
  {/if}

  <div>
    <h3 class="mt-0 mb-1 text-sm font-semibold">Søg selv på YouTube</h3>
    <ul class="m-0 flex list-none flex-wrap gap-x-6 p-0">
      {#each searches as s}
        <li><a href={url(s.q)} target="_blank" rel="noopener noreferrer" class="inline-flex min-h-11 items-center gap-2 font-semibold">{s.label} <ExternalLink class="size-3.5" aria-hidden="true" /></a></li>
      {/each}
    </ul>
    <p class="m-0 text-xs text-muted-foreground">Videoerne er ikke lavet eller kontrolleret af Elbil-guiden{videos.length ? ' – vi har kun tjekket, at de findes og handler om modellen' : ''}. Tal i dem kan gælde en anden variant eller et andet marked.</p>
  </div>
</div>
