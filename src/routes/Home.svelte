<script lang="ts">
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import PlugZap from '@lucide/svelte/icons/plug-zap';
  import Users from '@lucide/svelte/icons/users';
  import Package from '@lucide/svelte/icons/package';
  import Caravan from '@lucide/svelte/icons/caravan';
  import Car from '@lucide/svelte/icons/car';
  import { catalog } from '../lib/state.svelte';
  import { match } from '../lib/match.svelte';
  import { Button } from '$lib/components/ui/button';
  import Notice from '../components/Notice.svelte';
  import Evidence from '../components/Evidence.svelte';
  import Unknown from '../components/Unknown.svelte';

  const icons: Record<string, typeof Car> = { 'uden-egen-lader': PlugZap, 'familie-bagsaede': Users, hundebur: Package, 'langtur-campingvogn': Caravan };
  const brands = new Set(catalog.variants.map((v) => v.brand)).size;
  const stats = [
    ['Varianter', catalog.variants.length],
    ['Mærker', brands],
    ['Observationer', catalog.observations.length],
  ] as const;
  const updated = catalog.generated_at.slice(0, 10);
  // Dækningsnoten har tallene som pladsholdere, så den altid passer til kataloget.
  const note = catalog.coverage.brands_missing_note.replace('{brands}', String(brands)).replace('{variants}', catalog.variants.length.toLocaleString('da-DK'));

  // Noten kan lukkes; valget huskes i browseren.
  const HIDE = 'elbil-guide:coverage-note-hidden';
  let showNote = $state(true);
  try {
    showNote = localStorage.getItem(HIDE) !== '1';
  } catch {
    /* lageret er blokeret – noten vises */
  }
  function hideNote() {
    showNote = false;
    try {
      localStorage.setItem(HIDE, '1');
    } catch {
      /* lageret er blokeret – noten er kun lukket, til siden genindlæses */
    }
  }
</script>

{#if showNote}<Notice tone="info" ondismiss={hideNote}>{note} <a href="/about">Se dækning og kilder</a></Notice>{/if}

<section class="grid items-start gap-8 py-8 lg:grid-cols-12 lg:py-12">
  <div class="lg:col-span-7">
    <h1 class="mt-0">Find den rigtige elbil til din hverdag</h1>
    <p class="max-w-[60ch] text-lg leading-7 text-muted-foreground">Vælg ud fra din kørsel, din opladning og din økonomi. Alle anbefalinger kan efterprøves med kilder og antagelser.</p>
    <div class="mt-6 flex flex-wrap gap-3 max-sm:flex-col">
      <Button size="lg" href="/find">Find min bil <ArrowRight aria-hidden="true" /></Button>
      <Button size="lg" variant="outline" href="/explore">Udforsk biler</Button>
      {#if match.wishes.hard.length}<Button size="lg" variant="teal" href="/explore?profil=model&sort=match">Se de {match.count} biler, der matcher dig</Button>{/if}
    </div>
  </div>
  <aside class="rounded-lg border bg-card p-6 max-sm:p-4 lg:col-span-5" aria-labelledby="data-title">
    <div class="flex items-baseline justify-between gap-3 border-b pb-4 max-sm:hidden">
      <h2 id="data-title" class="m-0 text-base">Dokumenteret datagrundlag</h2>
      <span class="font-mono text-xs text-muted-foreground" title="Data senest opdateret">{updated}</span>
    </div>
    <dl class="m-0 grid grid-cols-3 gap-3 border-b py-4 max-sm:pt-0">
      {#each stats as [label, n]}
        <div><dt class="eyebrow">{label}</dt><dd class="m-0 text-2xl font-bold tabular-nums">{n.toLocaleString('da-DK')}</dd></div>
      {/each}
    </dl>
    <p class="text-sm text-muted-foreground max-sm:hidden">Hvert tal i guiden er mærket med sin evidenstype. Manglende data vises ærligt som «Ukendt».</p>
    <div class="mt-3 flex flex-wrap gap-2">
      <Evidence kind="factory" /><Evidence kind="independent" /><Evidence kind="estimate" /><Unknown />
    </div>
  </aside>
</section>

<section aria-labelledby="insp" class="pb-4">
  <h2 id="insp" class="mt-0 mb-1 font-serif text-[26px] leading-[34px] lg:text-[34px] lg:leading-[42px]">Inspiration</h2>
  <p class="mt-0 mb-6 text-muted-foreground">Start fra et konkret hverdagsbehov – hver indgang forklarer sine udvælgelseskriterier åbent.</p>
  <ul class="m-0 grid list-none gap-4 p-0 md:grid-cols-2 lg:gap-6">
    {#each catalog.inspirations as i (i.inspiration_id)}
      {@const Icon = icons[i.inspiration_id] ?? Car}
      <li>
        <a href="/inspiration?i={i.inspiration_id}" class="flex h-full gap-4 rounded-lg border bg-card p-6 text-foreground no-underline transition-colors duration-100 hover:border-primary hover:bg-surface-low max-sm:p-4">
          <span class="flex size-11 shrink-0 items-center justify-center rounded-md bg-muted text-primary"><Icon class="size-5" aria-hidden="true" /></span>
          <span>
            <span class="block text-xl leading-7 font-semibold">{i.title_da}</span>
            <span class="mt-1 block text-sm leading-5 text-muted-foreground">{i.rationale_da}</span>
          </span>
        </a>
      </li>
    {/each}
  </ul>
</section>
