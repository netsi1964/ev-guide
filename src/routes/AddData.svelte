<script lang="ts">
  import { tick } from 'svelte';
  import template from '../../prompts/data-collection-prompt.md?raw';
  import wantedFile from '../../data/wanted-models.json';
  import { catalog, today } from '../lib/state.svelte';
  import { allBrands, fillDataPrompt, missingModels, norm, type ExcludedModel, type WantedModel } from '../lib/dataPrompt';
  import Copy from '@lucide/svelte/icons/copy';
  import Check from '@lucide/svelte/icons/check';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import * as Card from '$lib/components/ui/card';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { Label } from '$lib/components/ui/label';
  import { Select } from '$lib/components/ui/select';
  import Notice from '../components/Notice.svelte';

  const wanted = wantedFile.models as WantedModel[];
  const excluded = (wantedFile as { excluded?: ExcludedModel[] }).excluded ?? [];
  const missing = missingModels(wanted, catalog.variants);
  const missingCount = (b: string) => missing.filter((w) => norm(w.brand) === norm(b)).length;
  const brands = allBrands(wanted, catalog.variants);
  const brandItems = brands.map((b) => ({ value: b, label: missingCount(b) ? `${b} (${missingCount(b)} mangler)` : b }));

  /** Mærker med manglende modeller, grupperet pr. prioritet. */
  const groups = [1, 2].map((p) => {
    const byBrand = new Map<string, WantedModel[]>();
    for (const w of missing.filter((w) => w.priority === p)) byBrand.set(w.brand, [...(byBrand.get(w.brand) ?? []), w]);
    return { priority: p, brands: [...byBrand] };
  });

  let brand = $state(missing[0]?.brand ?? brands[0]);
  let copied = $state<'idle' | 'copied' | 'failed'>('idle');
  let textarea = $state<HTMLTextAreaElement>();
  const prompt = $derived(fillDataPrompt(template, brand, today, wanted, catalog.variants, excluded));

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      copied = 'copied';
    } catch {
      copied = 'failed';
      textarea?.select();
    }
  }

  async function pick(b: string) {
    brand = b;
    copied = 'idle';
    await tick();
    document.getElementById('build')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
</script>

<div class="mx-auto max-w-5xl">
  <p class="eyebrow m-0">Til redaktionen</p>
  <h1>Tilføj flere modeller</h1>
  <p class="max-w-[65ch] text-base">
    Kataloget dækker {new Set(catalog.variants.map((v) => v.brand + v.model)).size} modeller fra {new Set(catalog.variants.map((v) => v.brand)).size} mærker.
    Her kan du lave en færdig prompt til en sprogmodel med websøgning (fx ChatGPT, Claude, Perplexity eller Gemini), som henter priser og tekniske data for ét mærke ad gangen – i præcis det format, kataloget bruger.
  </p>

  <Card.Root class="mt-6">
    <Card.Content class="grid gap-4 sm:grid-cols-3">
      <div>
        <p class="eyebrow m-0">Mangler</p>
        <p class="m-0 font-mono text-3xl font-medium">{missing.length}</p>
        <p class="m-0 text-sm text-muted-foreground">af {wanted.length} kandidater på listen</p>
      </div>
      <div>
        <p class="eyebrow m-0">Høj prioritet</p>
        <p class="m-0 font-mono text-3xl font-medium">{missing.filter((w) => w.priority === 1).length}</p>
        <p class="m-0 text-sm text-muted-foreground">modeller med stort dansk salg</p>
      </div>
      <div>
        <p class="eyebrow m-0">Mærker uden data</p>
        <p class="m-0 font-mono text-3xl font-medium">{groups.flatMap((g) => g.brands).filter(([b]) => !catalog.variants.some((v) => norm(v.brand) === norm(b))).length}</p>
        <p class="m-0 text-sm text-muted-foreground">ingen varianter i kataloget endnu</p>
      </div>
    </Card.Content>
  </Card.Root>

  <h2 id="build" class="scroll-mt-24">Lav prompten</h2>
  <Card.Root>
    <Card.Content class="grid gap-4">
      <div class="flex flex-wrap items-end gap-3">
        <div class="grid gap-1.5">
          <Label for="brand">Mærke</Label>
          <Select id="brand" items={brandItems} value={brand} onValueChange={(v) => { brand = v; copied = 'idle'; }} class="min-w-64" />
        </div>
        <Button onclick={copy}>
          {#if copied === 'copied'}<Check aria-hidden="true" /> Kopieret{:else}<Copy aria-hidden="true" /> Kopiér prompt{/if}
        </Button>
        <Button variant="outline" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden="true" /> Åbn ChatGPT</Button>
      </div>
      <p class="m-0 text-sm text-muted-foreground" role="status">
        {#if copied === 'copied'}Prompten for {brand} er kopieret. Sæt den ind i en sprogmodel med websøgning slået til.
        {:else if copied === 'failed'}Browseren tillod ikke kopiering. Teksten er markeret – kopiér den med ⌘/Ctrl+C.
        {:else}Prompten er udfyldt med dagens dato, de modeller fra {brand}, der mangler, og dem kataloget allerede har.{/if}
      </p>
      <div class="relative">
        <textarea bind:this={textarea} readonly aria-label="Prompt til dataindsamling for {brand}" class="h-80 w-full rounded-md border border-input bg-surface-low p-3 pr-16 font-mono text-xs sm:pr-32" value={prompt}></textarea>
        <Button variant="outline" size="sm" class="absolute top-2 right-4 bg-card max-sm:size-11 max-sm:px-0" onclick={copy} aria-label="Kopiér prompten">
          {#if copied === 'copied'}<Check aria-hidden="true" />{:else}<Copy aria-hidden="true" />{/if}
          <span class="max-sm:hidden">{copied === 'copied' ? 'Kopieret' : 'Kopiér'}</span>
        </Button>
      </div>
    </Card.Content>
  </Card.Root>

  <h2>Sådan kommer data med i kataloget</h2>
  <ol class="grid max-w-[70ch] list-decimal gap-2 pl-5 text-base">
    <li>Vælg et mærke, kopiér prompten, og sæt den ind i en sprogmodel med websøgning. Ét mærke pr. samtale giver de bedste svar.</li>
    <li>Svaret består af JSON (varianter, priser, målinger og kilder) og en kort dansk rapport om, hvad der ikke kunne findes. Finder sprogmodellen ikke importørens egen pris, må den bruge en prisportal, et bilmedie eller en forhandler – den slags priser vises med mærket «Uofficiel pris».</li>
    <li>Åbn et par af kildelinkene, og kontrollér, at priserne og tallene faktisk står der. Sprogmodeller kan tage fejl.</li>
    <li>Giv svaret til den, der vedligeholder kataloget. Det lægges ind med <code>scripts/import-llm-data.ts</code>, valideres og bygges, før det vises her – og varianter uden en dansk pris kommer ikke med.</li>
  </ol>
  <Notice tone="info">Data fra sprogmodeller får samme evidensregler som resten af kataloget: hver værdi skal have en kilde, og intet bliver gættet.</Notice>

  <h2>Modeller der mangler</h2>
  <p class="max-w-[65ch] text-sm text-muted-foreground">
    Listen er kandidater, som menes at blive solgt i Danmark – ikke en bekræftelse. Modeller, der allerede har mindst én variant i kataloget, er ikke med.
    Kendte huller i eksisterende modeller (mål, bagagerum, vinterrækkevidde) står under <a href="/about">Dækning og kilder</a>.
  </p>
  {#each groups as g}
    {#if g.brands.length}
      <h3 class="mt-6">{g.priority === 1 ? 'Høj prioritet' : 'Øvrige'} <span class="font-normal text-muted-foreground">· {g.brands.reduce((n, [, m]) => n + m.length, 0)} modeller</span></h3>
      <ul class="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
        {#each g.brands as [b, models]}
          <li class="flex flex-col gap-2 rounded-lg border bg-card p-4">
            <div class="flex items-center justify-between gap-2">
              <strong class="text-base">{b}</strong>
              <Button variant="link" size="sm" onclick={() => pick(b)}>Lav prompt</Button>
            </div>
            <div class="flex flex-wrap gap-1.5">
              {#each models as m}
                <Badge variant="outline" title={m.note}>{m.model}{#if m.status === 'upcoming'} · kommer{m.expected_launch ? ` ${new Date(m.expected_launch).toLocaleDateString('da-DK', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}, ingen dansk pris{:else if m.status === 'no_dk_price'} · ingen dansk pris{/if}</Badge>
              {/each}
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  {/each}
  {#if excluded.length}
    <h2>Undersøgt og fravalgt</h2>
    <p class="max-w-[65ch] text-sm text-muted-foreground">
      Modeller, der er undersøgt og ikke indgår i det danske modelprogram. De tæller ikke som mangler, og prompten beder sprogmodellen om ikke at indsamle dem. De kan tages ind igen, hvis der kommer ny dokumentation.
    </p>
    <ul class="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
      {#each excluded as e}
        <li class="flex flex-col gap-1 rounded-lg border bg-card p-4">
          <strong class="text-base">{e.brand} {e.model}</strong>
          <span class="text-sm">{e.reason}</span>
          <span class="text-xs text-muted-foreground">Kontrolleret {e.verified_on} · <a href={e.source_url} target="_blank" rel="noopener noreferrer">kilde</a></span>
        </li>
      {/each}
    </ul>
  {/if}
</div>
