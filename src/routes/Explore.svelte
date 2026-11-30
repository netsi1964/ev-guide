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
  import { NativeSelect, NativeSelectOption } from '$lib/components/ui/native-select';
  import { Separator } from '$lib/components/ui/separator';
  import CarCard from '../components/CarCard.svelte';
  import Explain from '../components/Explain.svelte';
  import { cn } from '$lib/utils';

  let filtersOpen = $state(false);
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
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
    } catch {
      /* manuel kopiering fra adresselinjen */
    }
  }
</script>

{#snippet control(f: Facet)}
  {@const pid = paramFor(f)}
  <div class="space-y-1.5">
    {#if f.type === 'boolean'}
      <div class="flex min-h-11 items-center gap-2">
        <Checkbox id={pid} checked={params.get(pid) === '1'} onCheckedChange={(c) => set(pid, c ? '1' : null)} />
        <Label for={pid}>{f.label_da}</Label>
      </div>
    {:else if f.type === 'enum'}
      {@const cur = (params.get(pid) ?? '').split(',').filter(Boolean)}
      <fieldset class="m-0 border-0 p-0">
        <legend class="mb-1 text-sm font-medium">{f.label_da}</legend>
        <div class="flex flex-wrap gap-x-4 gap-y-1">
          {#each enumValues(f) as val}
            {@const vid = `${pid}-${val}`}
            <div class="flex min-h-9 items-center gap-2">
              <Checkbox id={vid} checked={cur.includes(val)} onCheckedChange={(c) => set(pid, (c ? [...cur, val] : cur.filter((x) => x !== val)).join(',') || null)} />
              <Label for={vid} class="font-normal">{val}</Label>
            </div>
          {/each}
        </div>
      </fieldset>
    {:else}
      {@const r = range(f)}
      <Label for={pid} class="block">{f.label_da} <span class="font-normal text-muted-foreground">({f.direction === 'lower' ? 'højst' : 'mindst'}, {f.unit})</span></Label>
      <Input id={pid} type="number" disabled={r.empty && !params.get(pid)} min={r.min} max={r.max} step="any" inputmode="decimal" value={params.get(pid) ?? ''} placeholder={r.empty ? 'Ingen data endnu' : `${r.min}–${r.max}`} onchange={(e) => set(pid, e.currentTarget.value)} />
    {/if}
    <Explain label="Hvad betyder det?" small>
      <p class="text-sm"><strong>Definition:</strong> {f.definition_da}<br /><strong>I praksis:</strong> {f.practical_da}<br /><strong>Sammenlignelighed:</strong> {f.comparability_rules}</p>
    </Explain>
  </div>
{/snippet}

<h1>Udforsk biler</h1>
<Button variant="outline" class="mb-4 lg:hidden" aria-expanded={filtersOpen} aria-controls="filters" onclick={() => (filtersOpen = !filtersOpen)}>
  <SlidersHorizontal aria-hidden="true" /> Filtre {active.length ? `(${active.length})` : ''} · {sorted.length} resultater
</Button>
<div class="grid items-start gap-6 lg:grid-cols-[300px_1fr]">
  <Card.Root class={cn('text-base lg:sticky lg:top-20 lg:block', !filtersOpen && 'hidden')}>
    <Card.Content>
      <form class="space-y-4" id="filters" onsubmit={(e) => e.preventDefault()} aria-label="Filtre">
        <div class="space-y-1.5">
          <Label for="q">Søg mærke eller model</Label>
          <Input id="q" type="search" value={q} oninput={(e) => set('q', e.currentTarget.value)} />
        </div>
        <div class="space-y-1.5">
          <Label for="price">Maks. pris (kr.)</Label>
          <Input id="price" type="number" step="1000" min="0" inputmode="numeric" value={priceMax ?? ''} onchange={(e) => set('price', e.currentTarget.value)} />
        </div>
        {#each prominent as f}{@render control(f)}{/each}
        <Separator />
        <Explain label="Avancerede filtre">
          <div class="space-y-4">
            {#each groups as g}
              <h3 class="mb-0">{g}</h3>
              {#each advanced.filter((f) => f.group === g) as f}{@render control(f)}{/each}
            {/each}
          </div>
        </Explain>
        <div class="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onclick={reset}>Nulstil filtre</Button>
          <Button variant="outline" size="sm" onclick={copy}>Kopiér link</Button>
        </div>
        <p class="text-sm text-muted-foreground">Filtre i forskellige grupper kombineres med OG; flere valg i samme gruppe med ELLER. Linket indeholder kun offentlige filtre.</p>
      </form>
    </Card.Content>
  </Card.Root>

  <section aria-labelledby="res" class="space-y-4">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <h2 id="res" class="m-0" aria-live="polite">{sorted.length} resultater</h2>
      <div class="grid gap-1.5">
        <Label for="sort">Sortér</Label>
        <NativeSelect id="sort" value={sort} onchange={(e) => set('sort', e.currentTarget.value)}>
          <NativeSelectOption value="price">Pris, lav til høj</NativeSelectOption>
          <NativeSelectOption value="price_desc">Pris, høj til lav</NativeSelectOption>
          <NativeSelectOption value="winter">Vinterrækkevidde</NativeSelectOption>
          <NativeSelectOption value="name">Navn</NativeSelectOption>
        </NativeSelect>
      </div>
    </div>
    {#if active.length}
      <ul class="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Aktive filtre">
        {#each active as a}
          <li>
            <Badge variant="secondary" class="h-auto gap-1 py-0.5 pr-0.5 text-sm">
              {a.label}
              <Button variant="ghost" size="icon-xs" aria-label="Fjern filter {a.label}" onclick={() => set(a.key, null)}><X /></Button>
            </Badge>
          </li>
        {/each}
      </ul>
    {/if}
    {#if result.unknownOnly}
      <p class="text-sm" role="status">ℹ {result.unknownOnly} bil(er) udelukkes alene fordi en filterværdi er ukendt (ikke fordi de fejler filteret).</p>
    {/if}
    {#if sorted.length}
      <div class="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">{#each sorted as id (id)}<CarCard {id} />{/each}</div>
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
