<script lang="ts">
  import { app, idx, today } from '../lib/state.svelte';
  import { dkk, variantName, formatValue } from '../lib/catalog';
  let { id, note = '' }: { id: string; note?: string } = $props();
  const v = $derived(idx.variant(id)!);
  const price = $derived(idx.price(id, today));
  const inCompare = $derived(app.compare.includes(id));
  const keys = ['range_winter_km', 'dc_10_80_min', 'trunk_l'];
  let full = $state(false);
</script>

<article class="card">
  <div class="thumb" role="img" aria-label="Intet billede tilgængeligt for {variantName(v)}">Billede mangler</div>
  <h3 style="margin-top:0"><a href="/variant/{id}">{variantName(v)}</a></h3>
  <p class="muted small" style="margin:0">{v.generation} · {v.model_year ?? 'årgang ukendt'} · {v.drivetrain.toUpperCase()}</p>
  <p style="margin:.4rem 0"><strong>{price ? dkk(price.price) : 'Pris ukendt'}</strong>
    {#if price && !price.delivery_known}<span class="muted small">(levering ukendt)</span>{/if}
    {#if price?.offer.valid_until && price.offer.valid_until < today}<span class="badge demo">Prisliste udløbet</span>{:else if price?.offer.kind !== 'list' && price}<span class="badge">Kampagne til {price.offer.valid_until}</span>{/if}
  </p>
  <dl class="small" style="margin:0">
    {#each keys as k}
      {@const f = idx.facetById.get(k)}
      {@const r = idx.resolve(id, k)}
      <div class="row" style="gap:.4rem"><dt class="muted">{f?.label_da}:</dt><dd style="margin:0">{formatValue(r?.value, f?.unit)}</dd></div>
    {/each}
  </dl>
  {#if note}<p class="small">{note}</p>{/if}
  <div class="row" style="margin-top:.6rem">
    <button class="btn small" aria-pressed={inCompare} onclick={() => { if (!app.toggleCompare(id)) full = true; else full = false; }}>
      {inCompare ? '✓ I sammenligning' : '+ Sammenlign'}
    </button>
    <a class="btn small" href="/variant/{id}">Detaljer</a>
  </div>
  {#if full}<p role="alert" class="small">Du kan højst sammenligne 3 varianter. Fjern en først.</p>{/if}
</article>
