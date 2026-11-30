<script lang="ts">
  import PlugZap from '@lucide/svelte/icons/plug-zap';
  import Users from '@lucide/svelte/icons/users';
  import Package from '@lucide/svelte/icons/package';
  import Caravan from '@lucide/svelte/icons/caravan';
  import Car from '@lucide/svelte/icons/car';
  import { Badge } from '$lib/components/ui/badge';
  import { router } from '../lib/router.svelte';
  import { catalog, idx, today } from '../lib/state.svelte';
  import { Button } from '$lib/components/ui/button';
  import CarCard from '../components/CarCard.svelte';

  const icons: Record<string, typeof Car> = { 'uden-egen-lader': PlugZap, 'familie-bagsaede': Users, hundebur: Package, 'langtur-campingvogn': Caravan };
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
  {#each catalog.inspirations as i (i.inspiration_id)}
    {@const on = i.inspiration_id === selId}
    {@const Icon = icons[i.inspiration_id] ?? Car}
    <Button variant={on ? 'default' : 'outline'} aria-current={on ? 'true' : undefined} href="/inspiration?i={i.inspiration_id}"><Icon aria-hidden="true" /> {i.title_da}</Button>
  {/each}
</div>

{#if sel}
  <section class="mt-8 rounded-lg border bg-surface-low p-6 max-sm:p-4" aria-labelledby="sel-title">
    <h2 id="sel-title" class="mt-0 mb-3">{sel.title_da}</h2>
    <p class="max-w-[70ch] text-lg leading-7"><strong>Redaktionel begrundelse:</strong> {sel.rationale_da}</p>
    <ul class="m-0 mt-3 flex list-none flex-wrap gap-2 p-0" aria-label="Kriterier">
      {#each sel.criteria as c}<li><Badge variant="outline">{c.label_da}</Badge></li>{/each}
    </ul>
    <p class="mb-0 text-sm text-muted-foreground">Samme katalog og sammenligning som resten af appen. {#if unknownCount}{unknownCount} bil(er) udelades, fordi en værdi er ukendt.{/if}</p>
  </section>
  {#if matches.length}
    <div class="mt-8 grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-6 max-sm:gap-4">{#each matches as v (v.variant_id)}<CarCard id={v.variant_id} />{/each}</div>
  {:else}
    <p class="mt-6">Ingen biler opfylder kriterierne med dokumenteret data. <a href="/explore">Udforsk selv</a>.</p>
  {/if}
{:else}
  <p class="mt-6 text-muted-foreground">Vælg en indgang ovenfor. Billeder mærkes som illustrative, når de ikke viser den præcise variant.</p>
{/if}
