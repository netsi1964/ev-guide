<script lang="ts">
  import Search from '@lucide/svelte/icons/search';
  import ShieldAlert from '@lucide/svelte/icons/shield-alert';
  import Lock from '@lucide/svelte/icons/lock';
  import { app, catalog, idx, today } from '../lib/state.svelte';
  import { Button } from '$lib/components/ui/button';
  import { Input } from '$lib/components/ui/input';
  import { SegmentedControl } from '$lib/components/ui/segmented-control';
  import Notice from '../components/Notice.svelte';
  import DisclaimerText from '../components/DisclaimerText.svelte';
  import Evidence from '../components/Evidence.svelte';
  import Unknown from '../components/Unknown.svelte';
  import ShareProfile from '../components/ShareProfile.svelte';
  import PriceSource from '../components/PriceSource.svelte';
  import Explain from '../components/Explain.svelte';

  let confirmed = $state(false);
  const nf = (n: number) => n.toLocaleString('da-DK');

  // Sektionsnavigation. Artifact-buildet bruger adressens #navn til ruter, så der scrolles uden at ændre adressen.
  const sections = [
    { id: 'daekning', label: 'Dækning pr. mærke' },
    { id: 'evidens', label: 'Sådan læses tallene' },
    { id: 'kilder', label: 'Kilder' },
    { id: 'ansvar', label: 'Ansvar' },
    { id: 'privatliv', label: 'Privatliv og profil' },
  ];
  function jump(e: MouseEvent, id: string) {
    e.preventDefault();
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    el?.focus({ preventScroll: true });
  }

  // Dækning pr. mærke: hvor stor en del af alle (variant × egenskab) har en dokumenteret værdi, delt på evidenstype.
  const facetCount = catalog.facets.length;
  const brandRows = (() => {
    const active = catalog.variants.filter((v) => v.status === 'active');
    const kindOf = new Map<string, 'factory' | 'independent' | 'estimate'>();
    for (const o of catalog.observations) {
      if (o.value === null) continue;
      const key = `${o.variant_id}|${o.facet_id}`;
      // Uafhængig måling vinder over fabriksdata for samme egenskab.
      if (kindOf.get(key) !== 'independent') kindOf.set(key, o.evidence_kind as 'factory' | 'independent' | 'estimate');
    }
    const byBrand = new Map<string, { variants: number; factory: number; independent: number; estimate: number; official: number }>();
    for (const v of active) {
      const r = byBrand.get(v.brand) ?? { variants: 0, factory: 0, independent: 0, estimate: 0, official: 0 };
      r.variants++;
      if (idx.price(v.variant_id, today)?.official) r.official++;
      for (const f of catalog.facets) {
        const k = kindOf.get(`${v.variant_id}|${f.facet_id}`);
        if (k) r[k]++;
      }
      byBrand.set(v.brand, r);
    }
    return [...byBrand].map(([brand, r]) => {
      const cells = r.variants * facetCount;
      const pct = (n: number) => (n / cells) * 100;
      return { brand, ...r, f: pct(r.factory), i: pct(r.independent), e: pct(r.estimate), total: pct(r.factory + r.independent + r.estimate) };
    }).sort((a, b) => b.total - a.total || a.brand.localeCompare(b.brand, 'da'));
  })();
  const overall = (() => {
    const cells = brandRows.reduce((n, r) => n + r.variants, 0) * facetCount;
    const known = brandRows.reduce((n, r) => n + r.factory + r.independent + r.estimate, 0);
    return Math.round((known / cells) * 100);
  })();
  const activeCount = brandRows.reduce((n, r) => n + r.variants, 0);
  const officialCount = brandRows.reduce((n, r) => n + r.official, 0);
  const note = catalog.coverage.brands_missing_note.replace('{brands}', String(brandRows.length)).replace('{variants}', nf(catalog.variants.length));

  // Kilder: søgbar og filtrerbar liste, vist i bidder – der er flere hundrede.
  const KIND: Record<string, string> = {
    importer_price_list: 'Importørens prisliste',
    importer_spec: 'Importørens specifikationer',
    independent_test: 'Uafhængig test',
    aggregator: 'Prisportal',
    editorial: 'Redaktionel',
  };
  const kindCounts = catalog.sources.reduce((m, s) => m.set(s.kind, (m.get(s.kind) ?? 0) + 1), new Map<string, number>());
  const kindItems = [{ value: 'all', label: `Alle (${catalog.sources.length})` }, ...Object.keys(KIND).filter((k) => kindCounts.get(k)).map((k) => ({ value: k, label: `${KIND[k]} (${kindCounts.get(k)})` }))];
  let kind = $state('all');
  let query = $state('');
  let limit = $state(20);
  const filtered = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return catalog.sources
      .filter((s) => (kind === 'all' || s.kind === kind) && (!q || `${s.publisher} ${s.scope} ${s.url}`.toLowerCase().includes(q)))
      .sort((a, b) => b.verified_on.localeCompare(a.verified_on) || a.publisher.localeCompare(b.publisher, 'da'));
  });
  $effect(() => {
    void kind;
    void query;
    limit = 20;
  });
  const host = (u: string) => {
    try {
      return new URL(u).hostname.replace(/^www\./, '');
    } catch {
      return u;
    }
  };
</script>

<div class="mx-auto max-w-6xl">
  <header class="max-w-[68ch] pt-2 pb-8">
    <h1 class="mb-3">Dækning og kilder</h1>
    <p class="m-0 text-lg leading-7 text-muted-foreground">
      Hvert tal i guiden peger på en kilde. Her kan du se, hvor godt hvert mærke er dokumenteret, hvor tallene kommer fra, og hvad guiden ikke kan stå inde for.
    </p>
  </header>

  <div class="grid gap-10 lg:grid-cols-[12rem_minmax(0,1fr)]">
    <nav aria-label="På denne side" class="max-lg:hidden">
      <ul class="sticky top-24 m-0 grid list-none gap-1 border-l p-0">
        {#each sections as s}
          <li><a href="#{s.id}" onclick={(e) => jump(e, s.id)} class="-ml-px block border-l-2 border-transparent py-1.5 pl-4 text-sm text-muted-foreground no-underline hover:border-primary hover:text-foreground">{s.label}</a></li>
        {/each}
      </ul>
    </nav>

    <div class="grid min-w-0 gap-16">
      <!-- Dækning: sidens hovedelement -->
      <section id="daekning" tabindex="-1" aria-labelledby="daekning-h" class="scroll-mt-24 outline-none">
        <h2 id="daekning-h" class="mt-0">Dækning pr. mærke</h2>
        <p class="max-w-[68ch] text-muted-foreground">
          Kataloget har {nf(activeCount)} aktive varianter fra {brandRows.length} mærker. Hver variant har {facetCount} egenskaber, og {overall} % af dem har en dokumenteret værdi, og {nf(officialCount)} varianter har en pris direkte fra importøren. Søjlen viser, hvor stor en del af mærkets egenskaber der er udfyldt, og hvor værdierne kommer fra.
        </p>

        <div class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm" aria-hidden="true">
          <span class="inline-flex items-center gap-2"><span class="size-3 rounded-sm bg-primary"></span> Fra importør eller producent</span>
          <span class="inline-flex items-center gap-2"><span class="size-3 rounded-sm border border-teal-foreground/30 bg-teal"></span> Uafhængig måling</span>
          <span class="inline-flex items-center gap-2"><span class="size-3 rounded-sm bg-surface-high"></span> Ukendt</span>
        </div>

        <ul class="mt-4 grid list-none gap-x-10 gap-y-1 p-0 md:grid-cols-2">
          {#each brandRows as r (r.brand)}
            <li class="grid grid-cols-[minmax(6.5rem,8rem)_minmax(0,1fr)_3rem] items-center gap-3 py-1.5">
              <a href="/explore?brand={encodeURIComponent(r.brand)}" class="truncate text-sm font-semibold text-foreground no-underline hover:text-primary hover:underline" title="Se {r.variants === 1 ? 'varianten' : `alle ${r.variants} varianter`} fra {r.brand} i Udforsk biler" aria-label="{r.brand}: se biler i Udforsk">{r.brand}</a>
              <span
                class="flex h-3 overflow-hidden rounded-full bg-surface-high"
                role="img"
                aria-label="{r.brand}: {Math.round(r.total)} % dokumenteret ({Math.round(r.f)} % fra importør, {Math.round(r.i)} % uafhængig måling), {r.variants} varianter"
              >
                <span class="h-full bg-primary" style:width="{r.f}%"></span>
                <span class="h-full bg-teal" style:width="{r.i}%"></span>
                <span class="h-full bg-primary/40" style:width="{r.e}%"></span>
              </span>
              <span class="text-right text-sm tabular-nums text-muted-foreground" aria-hidden="true">{Math.round(r.total)} %</span>
              <span class="col-span-3 -mt-1 text-xs text-muted-foreground max-sm:hidden" aria-hidden="true">{r.variants} {r.variants === 1 ? 'variant' : 'varianter'}{#if r.official < r.variants}, {r.official} med importørpris{/if}</span>
            </li>
          {/each}
        </ul>

        <div class="mt-8 grid max-w-[68ch] gap-2 border-t pt-4">
          <p class="m-0 text-sm text-muted-foreground">{note}</p>
          <Explain label="Kendte huller ({catalog.coverage.gaps.length})">
            <ul class="m-0 grid gap-2 pl-5 text-sm">{#each catalog.coverage.gaps as g}<li>{g}</li>{/each}</ul>
          </Explain>
          <Explain label="Noter fra gennemgangen af mærkerne">
            <ul class="m-0 grid gap-1 pl-5 text-sm">{#each catalog.coverage.brands_reviewed as b}<li>{b}</li>{/each}</ul>
          </Explain>
          <p class="m-0 text-xs text-muted-foreground">Katalogversion {catalog.catalog_version.slice(0, 7)}, opdateret {catalog.generated_at.slice(0, 10)}.</p>
        </div>
      </section>

      <section id="evidens" tabindex="-1" aria-labelledby="evidens-h" class="scroll-mt-24 outline-none">
        <h2 id="evidens-h" class="mt-0">Sådan læses tallene</h2>
        <p class="max-w-[68ch] text-muted-foreground">Ved hvert tal står et mærke, der fortæller, hvor værdien kommer fra.</p>
        <dl class="m-0 grid max-w-3xl gap-x-6 gap-y-4 sm:grid-cols-[11rem_1fr]">
          <dt><Evidence kind="factory" /></dt><dd class="m-0">Oplyst af importøren eller producenten.</dd>
          <dt><Evidence kind="independent" /></dt><dd class="m-0">Målt i en uafhængig test med angivne betingelser, fx vinter eller motorvej.</dd>
          <dt><Evidence kind="estimate" /></dt><dd class="m-0">Beregnet eller overført fra en lignende variant. Forskellen står ved tallet.</dd>
          <dt><PriceSource publisher="kilde" /></dt><dd class="m-0">Prisen kommer ikke fra importøren, men fx fra en prisportal. Den bruges kun, når importørens egen pris mangler.</dd>
          <dt><Unknown /></dt><dd class="m-0">Ingen dokumenteret værdi. En ukendt værdi tæller aldrig som opfyldt, når du har et krav.</dd>
          {#if catalog.demo}<dt><Evidence kind="demo" /></dt><dd class="m-0">Fiktive eksempeldata til prototypen.</dd>{/if}
        </dl>
      </section>

      <section id="kilder" tabindex="-1" aria-labelledby="kilder-h" class="scroll-mt-24 outline-none">
        <h2 id="kilder-h" class="mt-0">Kilder</h2>
        <p class="max-w-[68ch] text-muted-foreground">{nf(catalog.sources.length)} kilder, nyeste først. Vi linker kun til dem; indholdet tilhører udgiverne.</p>

        <div class="mt-4 grid gap-3">
          <SegmentedControl items={kindItems} bind:value={kind} aria-label="Kildetype" class="flex-wrap gap-1 sm:w-full" />
          <label class="relative block max-w-md">
            <span class="sr-only">Søg i kilder</span>
            <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" placeholder="Søg efter mærke, model eller udgiver" bind:value={query} class="pl-9" />
          </label>
        </div>

        <p class="mt-4 mb-2 text-sm text-muted-foreground" role="status">{filtered.length === catalog.sources.length ? `Viser ${Math.min(limit, filtered.length)} af ${nf(filtered.length)}` : `${nf(filtered.length)} kilder passer`}</p>
        {#if filtered.length}
          <ul class="m-0 list-none divide-y rounded-lg border bg-card p-0">
            {#each filtered.slice(0, limit) as s (s.source_id)}
              <li class="grid gap-x-6 gap-y-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div class="min-w-0">
                  <a href={s.url} rel="noopener noreferrer" target="_blank" class="font-semibold">{s.publisher}</a>
                  <span class="ml-2 text-xs text-muted-foreground">{host(s.url)}</span>
                  {#if s.scope}<p class="m-0 mt-1 line-clamp-2 text-sm text-muted-foreground" title={s.scope}>{s.scope}</p>{/if}
                </div>
                <div class="flex items-start gap-3 text-xs whitespace-nowrap text-muted-foreground sm:flex-col sm:items-end sm:gap-1">
                  <span class={s.kind === 'aggregator' ? 'font-semibold text-warning-foreground' : s.kind === 'independent_test' ? 'font-semibold text-foreground' : ''}>{KIND[s.kind] ?? s.kind}</span>
                  <time datetime={s.verified_on}>Kontrolleret {s.verified_on}</time>
                </div>
              </li>
            {/each}
          </ul>
          {#if filtered.length > limit}
            <Button variant="outline" class="mt-3" onclick={() => (limit += 40)}>Vis flere kilder ({nf(Math.min(40, filtered.length - limit))})</Button>
          {/if}
        {:else}
          <p class="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Ingen kilder passer. Prøv et andet ord, eller vælg «Alle».</p>
        {/if}

        {#if catalog.images.length}
          <div class="mt-6">
            <Explain label="Fotokreditering ({catalog.images.length} fotos fra Wikimedia Commons)">
              <p class="mt-0 text-sm text-muted-foreground">Fotos på modelniveau er mærket «illustrativt», fordi farve, fælge og udstyr kan afvige fra den konkrete variant.</p>
              <ul class="m-0 grid gap-1 pl-5 text-sm">
                {#each catalog.images as img}
                  <li>{img.alt_da}: {img.attribution}, {#if img.license_url}<a href={img.license_url} rel="noopener noreferrer license">{img.rights}</a>{:else}{img.rights}{/if}{#if img.source_url}{' '}(<a href={img.source_url} rel="noopener noreferrer">kilde</a>){/if}</li>
                {/each}
              </ul>
            </Explain>
          </div>
        {/if}
      </section>

      <section id="ansvar" tabindex="-1" aria-labelledby="ansvar-h" class="scroll-mt-24 outline-none">
        <h2 id="ansvar-h" class="mt-0 flex items-center gap-2"><ShieldAlert class="size-6 text-primary" aria-hidden="true" /> Ansvar</h2>
        <div class="max-w-[68ch] border-l-4 border-primary/30 pl-5 text-base leading-7">
          <DisclaimerText />
        </div>
      </section>

      <section id="privatliv" tabindex="-1" aria-labelledby="privatliv-h" class="scroll-mt-24 rounded-lg bg-surface-low p-6 outline-none max-sm:p-4">
        <h2 id="privatliv-h" class="mt-0 flex items-center gap-2"><Lock class="size-6 text-primary" aria-hidden="true" /> Privatliv og profil</h2>
        <ul class="max-w-[68ch] grid gap-2 pl-5 leading-7">
          <li>Ingen konti, ingen sporing og ingen annoncer. Anbefalinger påvirkes aldrig af betalte placeringer.</li>
          <li>Din profil, dit budget og din nuværende bil gemmes kun i denne browser.</li>
          <li>Deler du din profil, ligger den kun i den kode eller det link, du sender. Den gemmes ingen andre steder.</li>
          <li>Bruger du «Åbn sammenligning i ChatGPT», sendes bildata til OpenAI. Din profil sendes kun med, hvis du selv vælger det.</li>
          <li>Den, der hoster guiden, kan føre almindelig serverlog, fx IP-adresse og tidspunkt.</li>
        </ul>

        <h3>Del eller indlæs profil</h3>
        <ShareProfile />
        {#if app.storage !== 'ok'}
          <Notice role="alert" class="my-3">Lokal lagring er {app.storage === 'full' ? 'fuld' : 'blokeret'}. Din profil kan ikke gemmes; den gælder kun, til du lukker siden.</Notice>
        {/if}
        <div class="mt-6 flex flex-wrap items-center gap-3 border-t pt-4">
          {#if !confirmed}
            <Button variant="destructive" onclick={() => (confirmed = true)}>Slet min gemte profil</Button>
          {:else}
            <span>Vil du slette din profil i denne browser?</span>
            <Button class="bg-destructive text-white hover:bg-destructive/90 dark:text-[#690005]" onclick={() => { app.resetProfile(); confirmed = false; }}>Ja, slet profilen</Button>
            <Button variant="outline" onclick={() => (confirmed = false)}>Annullér</Button>
          {/if}
        </div>
      </section>
    </div>
  </div>
</div>
