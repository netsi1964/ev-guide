<script lang="ts">
  import { router } from '../lib/router.svelte';
  import { catalog, idx, today } from '../lib/state.svelte';
  import { Button } from '$lib/components/ui/button';
  import CarCard from '../components/CarCard.svelte';

  const selId = $derived(router.params.get('i'));
  const sel = $derived(catalog.inspirations.find((i) => i.inspiration_id === selId));
  const matches = $derived(
    sel
      ? catalog.variants.filter(
          (v) => v.status === 'active' && idx.price(v.variant_id, today) && sel.criteria.every((c) => idx.evaluate(v.variant_id, c, today).verdict === 'pass')
        )
      : []
  );
  const unknownCount = $derived(
    sel
      ? catalog.variants.filter(
          (v) => v.status === 'active' && sel.criteria.every((c) => idx.evaluate(v.variant_id, c, today).verdict !== 'fail') && !matches.includes(v)
        ).length
      : 0
  );
</script>

<h1>Inspiration</h1>
<div class="flex flex-wrap gap-2" role="group" aria-label="Vælg inspiration">
  {#each catalog.inspirations as i}
    {@const on = i.inspiration_id === selId}
    <Button size="sm" variant={on ? 'default' : 'outline'} aria-current={on ? 'true' : undefined} href="/inspiration?i={i.inspiration_id}">{i.title_da}</Button>
  {/each}
</div>

{#if sel}
  <h2>{sel.title_da}</h2>
  <p><strong>Redaktionel begrundelse:</strong> {sel.rationale_da}</p>
  <ul>{#each sel.criteria as c}<li>{c.label_da}</li>{/each}</ul>
  <p class="text-sm text-muted-foreground">Samme katalog og sammenligning som resten af appen. {#if unknownCount}{unknownCount} bil(er) udelades, fordi en værdi er ukendt.{/if}</p>
  {#if matches.length}
    <div class="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">{#each matches as v}<CarCard id={v.variant_id} />{/each}</div>
  {:else}
    <p>Ingen biler opfylder kriterierne med dokumenteret data. <a href="/explore">Udforsk selv</a>.</p>
  {/if}
{:else}
  <p class="text-muted-foreground">Vælg en indgang ovenfor. Billeder mærkes som illustrative, når de ikke viser den præcise variant.</p>
{/if}
