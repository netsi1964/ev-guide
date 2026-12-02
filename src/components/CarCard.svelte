<script lang="ts">
  import { idx, today } from '../lib/state.svelte';
  import { dkk, variantName, formatObs, drivetrainLabel } from '../lib/catalog';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import CarImage from './CarImage.svelte';
  import CompareToggle from './CompareToggle.svelte';
  import PriceSource from './PriceSource.svelte';
  import { match } from '../lib/match.svelte';

  let { id, note = '' }: { id: string; note?: string } = $props();
  const v = $derived(idx.variant(id)!);
  const price = $derived(idx.price(id, today));
  const fit = $derived(match.hardFit(id));
  const keys = [
    ['range_winter_km', 'Vinter'],
    ['dc_10_80_min', '10–80 %'],
    ['trunk_l', 'Bagagerum'],
  ] as const;
</script>

<article class="flex h-full flex-col overflow-hidden rounded-lg border bg-card">
  <CarImage {id} flush />
  <div class="flex flex-1 flex-col gap-3 p-6 max-sm:p-4">
    <p class="eyebrow m-0">{v.generation} · {v.model_year ?? 'årgang ukendt'} · {drivetrainLabel(v)}</p>
    {#if fit.total}
      <p class="m-0">
        {#if fit.fail}<Badge variant="destructive">✗ Opfylder ikke {fit.fail} af dine {fit.total} krav</Badge>
        {:else if fit.unknown}<Badge variant="unknown">? {fit.unknown} af dine krav kan ikke afgøres</Badge>
        {:else}<Badge variant="success">✓ Opfylder dine krav</Badge>{/if}
      </p>
    {/if}
    <h3 class="m-0 text-xl leading-7 font-semibold"><a href="/variant/{id}" class="text-foreground no-underline hover:underline">{variantName(v)}</a></h3>
    <p class="m-0 flex flex-wrap items-center gap-2">
      <strong class="text-2xl font-bold tabular-nums">{price ? dkk(price.price) : 'Pris ukendt'}</strong>
      {#if price?.offer.valid_until && price.offer.valid_until < today}
        <Badge variant="warning">Prisliste udløbet</Badge>
      {:else if price && price.offer.kind !== 'list'}
        <Badge variant="info">Kampagne til {price.offer.valid_until}</Badge>
      {/if}
      {#if price && !price.official}<PriceSource publisher={price.publisher} />{/if}
      {#if price && !price.delivery_known}<span class="text-sm text-muted-foreground">(levering ukendt)</span>{/if}
    </p>
    <dl class="m-0 grid grid-cols-3 gap-2 border-t pt-3">
      {#each keys as [k, label]}
        {@const f = idx.facetById.get(k)}
        {@const r = idx.resolve(id, k, false)}
        <div>
          <dt class="text-xs text-muted-foreground" title={f?.label_da}>{label}</dt>
          <dd class="m-0 font-mono text-sm {r ? 'text-foreground' : 'text-unknown-foreground'}">{r ? formatObs(r.obs, f?.unit) : 'Ukendt'}</dd>
        </div>
      {/each}
    </dl>
    {#if note}<p class="m-0 text-sm whitespace-pre-line">{note}</p>{/if}
    <div class="mt-auto flex flex-wrap items-center gap-2 pt-2">
      <CompareToggle {id} wide />
      <Button variant="link" href="/variant/{id}">Detaljer</Button>
    </div>
  </div>
</article>
