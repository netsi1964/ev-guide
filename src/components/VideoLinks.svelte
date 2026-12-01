<script lang="ts">
  import PlayCircle from '@lucide/svelte/icons/circle-play';
  import ExternalLink from '@lucide/svelte/icons/external-link';

  // Søgelinks til YouTube som inspiration. Det er søgninger, ikke udvalgte videoer – de virker altid, men
  // indholdet er ikke kontrolleret af Elbil-guiden.
  let { brand, model }: { brand: string; model: string } = $props();
  const name = $derived(`${brand} ${model}`);
  const searches = $derived([
    { label: 'Danske anmeldelser', q: `${name} anmeldelse` },
    { label: 'Prøvekørsel og review', q: `${name} review` },
    { label: 'Rækkevidde- og vintertest', q: `${name} range test winter` },
  ]);
  const url = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
</script>

<section aria-labelledby="video-h" class="rounded-lg border bg-card p-6 max-sm:p-4">
  <h2 id="video-h" class="m-0 flex items-center gap-2 text-base font-semibold"><PlayCircle class="size-5 text-primary" aria-hidden="true" /> Se {name} i video</h2>
  <ul class="mt-3 mb-2 grid list-none gap-1 p-0">
    {#each searches as s}
      <li><a href={url(s.q)} target="_blank" rel="noopener noreferrer" class="inline-flex min-h-11 items-center gap-2 font-semibold">{s.label} <ExternalLink class="size-3.5" aria-hidden="true" /></a></li>
    {/each}
  </ul>
  <p class="m-0 text-xs text-muted-foreground">Søgninger på YouTube – videoerne er ikke kontrolleret af Elbil-guiden, og tal i dem kan gælde en anden variant eller et andet marked.</p>
</section>
