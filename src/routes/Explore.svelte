<script lang="ts">
  import { router } from '../lib/router.svelte';
  import { catalog, idx, today } from '../lib/state.svelte';
  import { variantName } from '../lib/catalog';
  import type { Criterion, Facet } from '../lib/types';
  import X from '@lucide/svelte/icons/x';
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
  import * as Card from '$lib/components/ui/card';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { Checkbox } from '$lib/components/ui/checkbox';
  import { Input } from '$lib/components/ui/input';
  import { Label } from '$lib/components/ui/label';
  import { Select } from '$lib/components/ui/select';
  import { NumberInput } from '$lib/components/ui/number-input';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Notice from '../components/Notice.svelte';
  import CarCard from '../components/CarCard.svelte';
  import Explain from '../components/Explain.svelte';
  import { cn } from '$lib/utils';

  let filtersOpen = $state(false);
  const SORTS = [
    { value: 'price', label: 'Pris, lav til høj' },
    { value: 'price_desc', label: 'Pris, høj til lav' },
    { value: 'winter', label: 'Vinterrækkevidde' },
    { value: 'name', label: 'Navn' },
  ];
  const params = $derived(router.params);
  const q = $derived(params.get('q') ?? '');
  const sort = $derived(params.get('sort') ?? 'price');
  const priceMax = $derived(params.get('price') ? Number(params.get('price')) : null);

  const filterable = catalog.facets.filter((f) => f.filterable);
  const prominent = filterable.filter((f) => f.prominent);
  const advanced = filterable.filter((f) => !f.prominent);
  const groups = [...new Set(advanced.map((f) => f.group))];

  function opFor(f: Facet): Criterion['op'] {
    return f.type === 'boolean' ? 'true' : f.direction === 'lower' ? 'lte' : 'gte';
  }

  function paramFor(f: Facet) {
    return 'f_' + f.facet_id;
  }

  /** Aktive filtre fra URL. Enum: komma-separeret (ELLER inden for gruppen). */
  const active = $derived.by(() => {
    const out: { key: string; label: string; test: (id: string) => 'pass' | 'fail' | 'unknown' }[] = [];
    if (priceMax)
      out.push({
        key: 'price',
        label: `Pris højst ${priceMax.toLocaleString('da-DK')} kr.`,
        test: (id) => idx.evaluate(id, { facet_id: 'price_dkk', op: 'lte', value: priceMax }, today).verdict,
      });
    for (const f of filterable) {
      const raw = params.get(paramFor(f));
      if (!raw) continue;
      if (f.type === 'enum') {
        const opts = raw.split(',');
        out.push({
          key: paramFor(f),
          label: `${f.label_da}: ${opts.join(' eller ')}`,
          test: (id) => {
            const r = idx.resolve(id, f.facet_id);
            if (!r) return 'unknown';
            return opts.includes(String(r.value)) ? 'pass' : 'fail';
          },
        });
      } else {
        const op = opFor(f);
        const value = f.type === 'boolean' ? true : Number(raw);
        out.push({
          key: paramFor(f),
          label: f.type === 'boolean' ? f.label_da : `${f.label_da} ${op === 'lte' ? 'højst' : 'mindst'} ${Number(raw).toLocaleString('da-DK')} ${f.unit ?? ''}`,
          test: (id) => idx.evaluate(id, { facet_id: f.facet_id, op, value }, today).verdict,
        });
      }
    }
    return out;
  });

  function run(skip?: string) {
    const needle = q.trim().toLowerCase();
    const pass: string[] = [];
    let unknownOnly = 0;
    for (const v of catalog.variants) {
      if (v.status !== 'active') continue;
      if (needle && !variantName(v).toLowerCase().includes(needle)) continue;
      let fails = 0;
      let unknowns = 0;
      for (const a of active) {
        if (a.key === skip) continue;
        const t = a.test(v.variant_id);
        if (t === 'fail') fails++;
        else if (t === 'unknown') unknowns++;
      }
      if (fails) continue;
      if (unknowns) unknownOnly++;
      else pass.push(v.variant_id);
    }
    return { pass, unknownOnly };
  }

  const result = $derived(run());
  const sorted = $derived.by(() => {
    const ids = [...result.pass];
    const price = (id: string) => idx.price(id, today)?.price ?? Infinity;
    const winter = (id: string) => (idx.resolve(id, 'range_winter_km')?.value as number) ?? -1;
    ids.sort((a, b) => {
      if (sort === 'price_desc') return price(b) - price(a) || a.localeCompare(b);
      if (sort === 'winter') return winter(b) - winter(a) || a.localeCompare(b);
      if (sort === 'name') return variantName(idx.variant(a)!).localeCompare(variantName(idx.variant(b)!), 'da');
      return price(a) - price(b) || a.localeCompare(b);
    });
    return ids;
  });
  const suggestion = $derived.by(() => {
    if (result.pass.length || !active.length) return null;
    let best: { key: string; label: string; n: number } | null = null;
    for (const a of active) {
      const n = run(a.key).pass.length;
      if (n > (best?.n ?? 0)) best = { key: a.key, label: a.label, n };
    }
    return best;
  });

  function set(key: string, value: string | null) {
    const p = new URLSearchParams(router.search);
    if (value === null || value === '') p.delete(key);
    else p.set(key, value);
    router.replaceQuery(p);
  }
  function reset() {
    router.replaceQuery(new URLSearchParams());
  }
  function range(f: Facet): { min: number; max: number; empty: boolean } {
    const vals = catalog.observations.filter((o) => o.facet_id === f.facet_id && typeof o.value === 'number' && o.applicability !== 'model_level' && o.applicability !== 'unknown').map((o) => o.value as number);
    if (!vals.length) return { min: 0, max: 0, empty: true };
    return { min: Math.min(...vals), max: Math.max(...vals), empty: false };
  }
  function enumValues(f: Facet): string[] {
    return [...new Set(catalog.observations.filter((o) => o.facet_id === f.facet_id && o.value !== null).map((o) => String(o.value)))].sort();
  }
  let copied = $state(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      /* manuel kopiering fra adresselinjen */
    }
  }
</script>

{#snippet control(f: Facet)}
  {@const pid = paramFor(f)}
  <div class="grid gap-1.5">
    {#if f.type === 'boolean'}
      <div class="flex min-h-11 items-center gap-3">
        <Checkbox id={pid} checked={params.get(pid) === '1'} onCheckedChange={(c) => set(pid, c ? '1' : null)} />
        <Label for={pid}>{f.label_da}</Label>
      </div>
    {:else if f.type === 'enum'}
      {@const cur = (params.get(pid) ?? '').split(',').filter(Boolean)}
      <fieldset class="m-0 border-0 p-0">
        <legend class="mb-1 text-sm font-semibold">{f.label_da}</legend>
        <div class="flex flex-wrap gap-x-4 gap-y-1">
          {#each enumValues(f) as val}
            {@const vid = `${pid}-${val}`}
            <div class="flex min-h-11 items-center gap-3">
              <Checkbox id={vid} checked={cur.includes(val)} onCheckedChange={(c) => set(pid, (c ? [...cur, val] : cur.filter((x) => x !== val)).join(',') || null)} />
              <Label for={vid} class="font-normal">{val}</Label>
            </div>
          {/each}
        </div>
      </fieldset>
    {:else}
      {@const r = range(f)}
      <Label for={pid} class="block leading-5 font-semibold">{f.label_da} <span class="font-normal text-muted-foreground">({f.direction === 'lower' ? 'højst' : 'mindst'}, {f.unit})</span></Label>
      <NumberInput id={pid} disabled={r.empty && !params.get(pid)} min={r.min} max={r.max} step={0.1} value={params.get(pid) ? Number(params.get(pid)) : null} placeholder={r.empty ? 'Ingen data endnu' : `${r.min}–${r.max}`} onValueChange={(v) => set(pid, v == null ? null : String(v))} />
    {/if}
    <Explain label="Hvad betyder det?" small>
      <p class="text-sm text-muted-foreground"><strong class="text-foreground">Definition:</strong> {f.definition_da}<br /><strong class="text-foreground">I praksis:</strong> {f.practical_da}<br /><strong class="text-foreground">Sammenlignelighed:</strong> {f.comparability_rules}</p>
    </Explain>
  </div>
{/snippet}

<h1 class="lg:sr-only">Udforsk biler</h1>
<Button variant="outline" class="mb-4 w-full justify-between lg:hidden" aria-expanded={filtersOpen} aria-controls="filters" onclick={() => (filtersOpen = !filtersOpen)}>
  <span class="inline-flex items-center gap-2"><SlidersHorizontal aria-hidden="true" /> Filtre {active.length ? `(${active.length})` : ''} · {sorted.length} resultater</span>
  <ChevronDown class={cn('transition-transform', filtersOpen && 'rotate-180')} aria-hidden="true" />
</Button>
<div class="grid items-start gap-8 lg:grid-cols-12">
  <aside aria-label="Filtre" class={cn('rounded-lg border bg-card p-6 max-sm:p-4 lg:sticky lg:top-24 lg:col-span-4 lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:overscroll-contain', !filtersOpen && 'hidden')}>
    <form class="grid gap-4" id="filters" onsubmit={(e) => e.preventDefault()}>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="m-0 text-xl leading-7 font-semibold">Filtre</h2>
        <div class="flex items-center gap-1">
          <Button variant="link" size="sm" onclick={reset}>Nulstil filtre</Button>
          <Button variant="outline" size="sm" onclick={copy}>{copied ? 'Link kopieret' : 'Kopiér link'}</Button>
        </div>
      </div>
      <div class="grid gap-1.5">
        <Label for="q" class="font-semibold">Søg mærke eller model</Label>
        <Input id="q" type="search" placeholder="Fx Ioniq 5, Škoda" value={q} onValueChange={(v) => set('q', v)} />
      </div>
      <div class="grid gap-1.5">
        <Label for="price" class="font-semibold">Maks. pris (kr.)</Label>
        <NumberInput id="price" min={0} largeStep={10000} value={priceMax ?? null} onValueChange={(v) => set('price', v == null ? null : String(v))} />
      </div>
      <div class="grid gap-4 border-t pt-4">
        {#each prominent as f}{@render control(f)}{/each}
      </div>
      <div class="border-t pt-2">
        <Explain label="Avancerede filtre ({advanced.length} egenskaber)" large>
          <div class="grid gap-4 pt-2">
            {#each groups as g}
              <h3 class="eyebrow m-0 mt-2 uppercase">{g}</h3>
              {#each advanced.filter((f) => f.group === g) as f}{@render control(f)}{/each}
            {/each}
          </div>
        </Explain>
      </div>
      <p class="m-0 text-sm text-muted-foreground">Filtre i forskellige grupper kombineres med OG; flere valg i samme gruppe med ELLER. Linket indeholder kun offentlige filtre.</p>
    </form>
  </aside>

  <section aria-labelledby="res" class="grid gap-4 lg:col-span-8">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 id="res" class="m-0 tabular-nums" aria-live="polite">{sorted.length} resultater</h2>
      <div class="flex items-center gap-3">
        <Label for="sort" class="font-semibold">Sortér</Label>
        <Select id="sort" value={sort} onValueChange={(v) => set('sort', v)} class="min-w-52" items={SORTS} />
      </div>
    </div>
    {#if active.length}
      <ul class="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Aktive filtre">
        {#each active as a}
          <li>
            <Badge variant="secondary" class="h-8 gap-1 pr-1 pl-3">
              {a.label}
              <Button variant="ghost" size="icon-xs" class="rounded-full text-current" aria-label="Fjern filter {a.label}" onclick={() => set(a.key, null)}><X /></Button>
            </Badge>
          </li>
        {/each}
      </ul>
    {/if}
    {#if result.unknownOnly}
      <Notice tone="info" role="status">{result.unknownOnly} bil(er) udelukkes alene fordi en filterværdi er ukendt (ikke fordi de fejler filteret).</Notice>
    {/if}
    {#if sorted.length}
      <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-6 max-sm:gap-4">{#each sorted as id (id)}<CarCard {id} />{/each}</div>
    {:else}
      <Card.Root role="status" class="text-base">
        <Card.Content>
          <p><strong>Ingen biler matcher.</strong></p>
          {#if suggestion}
            <p>Hvis du fjerner «{suggestion.label}», får du {suggestion.n} resultat(er). Bilerne opfylder så ikke længere dette filter.</p>
            <Button variant="outline" onclick={() => set(suggestion.key, null)}>Fjern «{suggestion.label}»</Button>
          {/if}
        </Card.Content>
      </Card.Root>
    {/if}
  </section>
</div>
