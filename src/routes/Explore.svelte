<script lang="ts">
  import { router } from '../lib/router.svelte';
  import { catalog, idx, today } from '../lib/state.svelte';
  import { variantName } from '../lib/catalog';
  import type { Criterion, Facet } from '../lib/types';
  import CarCard from '../components/CarCard.svelte';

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
  <div style="margin:.8rem 0">
    {#if f.type === 'boolean'}
      <label><input type="checkbox" checked={params.get(paramFor(f)) === '1'} onchange={(e) => set(paramFor(f), e.currentTarget.checked ? '1' : null)} /> {f.label_da}</label>
    {:else if f.type === 'enum'}
      <fieldset style="margin:0">
        <legend>{f.label_da}</legend>
        {#each enumValues(f) as val}
          {@const cur = (params.get(paramFor(f)) ?? '').split(',').filter(Boolean)}
          <label style="margin-right:.8rem"><input type="checkbox" checked={cur.includes(val)} onchange={(e) => set(paramFor(f), (e.currentTarget.checked ? [...cur, val] : cur.filter((x) => x !== val)).join(',') || null)} /> {val}</label>
        {/each}
      </fieldset>
    {:else}
      {@const r = range(f)}
      <label class="field" style="margin:0">
        {f.label_da} ({f.direction === 'lower' ? 'højst' : 'mindst'}, {f.unit})
        <input type="number" disabled={r.empty && !params.get(paramFor(f))} min={r.min} max={r.max} step="any" inputmode="decimal" value={params.get(paramFor(f)) ?? ''} placeholder={r.empty ? 'Ingen data endnu' : `${r.min}–${r.max}`} onchange={(e) => set(paramFor(f), e.currentTarget.value)} />
      </label>
    {/if}
    <details><summary class="small muted">Hvad betyder det?</summary>
      <p class="small"><strong>Definition:</strong> {f.definition_da}<br /><strong>I praksis:</strong> {f.practical_da}<br /><strong>Sammenlignelighed:</strong> {f.comparability_rules}</p>
    </details>
  </div>
{/snippet}

<h1>Udforsk biler</h1>
<button class="btn filter-toggle" aria-expanded={filtersOpen} aria-controls="filters" onclick={() => (filtersOpen = !filtersOpen)}>
  Filtre {active.length ? `(${active.length})` : ''} · {sorted.length} resultater
</button>
<div class="explore">
  <form class="filters card" class:open={filtersOpen} id="filters" onsubmit={(e) => e.preventDefault()} aria-label="Filtre">
    <label class="field">Søg mærke eller model
      <input type="search" value={q} oninput={(e) => set('q', e.currentTarget.value)} />
    </label>
    <label class="field">Maks. pris (kr.)
      <input type="number" step="1000" min="0" inputmode="numeric" value={priceMax ?? ''} onchange={(e) => set('price', e.currentTarget.value)} />
    </label>
    {#each prominent as f}{@render control(f)}{/each}
    <details>
      <summary>Avancerede filtre</summary>
      {#each groups as g}
        <h3>{g}</h3>
        {#each advanced.filter((f) => f.group === g) as f}{@render control(f)}{/each}
      {/each}
    </details>
    <div class="row" style="margin-top:1rem">
      <button type="button" class="btn small" onclick={reset}>Nulstil filtre</button>
      <button type="button" class="btn small" onclick={copy}>Kopiér link</button>
    </div>
    <p class="small muted">Filtre i forskellige grupper kombineres med OG; flere valg i samme gruppe med ELLER. Linket indeholder kun offentlige filtre.</p>
  </form>

  <section aria-labelledby="res">
    <div class="row" style="justify-content:space-between">
      <h2 id="res" style="margin:0" aria-live="polite">{sorted.length} resultater</h2>
      <label>Sortér
        <select value={sort} onchange={(e) => set('sort', e.currentTarget.value)}>
          <option value="price">Pris, lav til høj</option>
          <option value="price_desc">Pris, høj til lav</option>
          <option value="winter">Vinterrækkevidde</option>
          <option value="name">Navn</option>
        </select>
      </label>
    </div>
    {#if active.length}
      <ul class="row" style="list-style:none;padding:0">
        {#each active as a}
          <li class="badge">{a.label} <button class="btn small" style="min-height:24px;padding:0 .4rem;border:0" aria-label="Fjern filter {a.label}" onclick={() => set(a.key, null)}>✕</button></li>
        {/each}
      </ul>
    {/if}
    {#if result.unknownOnly}
      <p class="small" role="status">ℹ {result.unknownOnly} bil(er) udelukkes alene fordi en filterværdi er ukendt (ikke fordi de fejler filteret).</p>
    {/if}
    {#if sorted.length}
      <div class="grid">{#each sorted as id (id)}<CarCard {id} />{/each}</div>
    {:else}
      <div class="card" role="status">
        <p><strong>Ingen biler matcher.</strong></p>
        {#if suggestion}
          <p>Hvis du fjerner «{suggestion.label}», får du {suggestion.n} resultat(er). Bilerne opfylder så ikke længere dette filter.</p>
          <button class="btn" onclick={() => set(suggestion.key, null)}>Fjern «{suggestion.label}»</button>
        {/if}
      </div>
    {/if}
  </section>
</div>
