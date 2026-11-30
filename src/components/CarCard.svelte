<script lang="ts">
  import { idx, today } from '../lib/state.svelte';
  import { dkk, variantName, formatValue } from '../lib/catalog';
  import * as Card from '$lib/components/ui/card';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import CompareToggle from './CompareToggle.svelte';

  let { id, note = '' }: { id: string; note?: string } = $props();
  const v = $derived(idx.variant(id)!);
  const price = $derived(idx.price(id, today));
  const keys = ['range_winter_km', 'dc_10_80_min', 'trunk_l'];
</script>

<Card.Root class="text-base">
  <div
    class="mx-4 grid aspect-[21/6] place-items-center rounded-lg bg-[repeating-linear-gradient(45deg,var(--muted),var(--muted)_10px,var(--background)_10px,var(--background)_20px)] text-xs text-muted-foreground"
    role="img"
    aria-label="Intet billede tilgængeligt for {variantName(v)}"
  >
    Billede mangler
  </div>
  <Card.Header>
    <Card.Title class="text-lg"><a href="/variant/{id}">{variantName(v)}</a></Card.Title>
    <Card.Description>{v.generation} · {v.model_year ?? 'årgang ukendt'} · {v.drivetrain.toUpperCase()}</Card.Description>
  </Card.Header>
  <Card.Content class="space-y-2">
    <p class="m-0 flex flex-wrap items-center gap-2">
      <strong class="text-lg">{price ? dkk(price.price) : 'Pris ukendt'}</strong>
      {#if price && !price.delivery_known}<span class="text-sm text-muted-foreground">(levering ukendt)</span>{/if}
      {#if price?.offer.valid_until && price.offer.valid_until < today}
        <Badge class="bg-warning-bg text-warning border-warning-border">Prisliste udløbet</Badge>
      {:else if price && price.offer.kind !== 'list'}
        <Badge variant="secondary">Kampagne til {price.offer.valid_until}</Badge>
      {/if}
    </p>
    <dl class="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-sm">
      {#each keys as k}
        {@const f = idx.facetById.get(k)}
        {@const r = idx.resolve(id, k)}
        <dt class="text-muted-foreground">{f?.label_da}</dt>
        <dd class="m-0 font-medium">{formatValue(r?.value, f?.unit)}</dd>
      {/each}
    </dl>
    {#if note}<p class="text-sm">{note}</p>{/if}
  </Card.Content>
  <Card.Footer class="flex-wrap gap-2">
    <CompareToggle {id} />
    <Button variant="ghost" size="sm" href="/variant/{id}">Detaljer</Button>
  </Card.Footer>
</Card.Root>
