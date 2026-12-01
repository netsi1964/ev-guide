<script lang="ts">
  import { idx } from '../lib/state.svelte';
  import { variantName } from '../lib/catalog';
  import { cn } from '$lib/utils';
  import Car from '@lucide/svelte/icons/car';

  /** Bilfoto med reserveret størrelse (16:9), kreditering og «illustrativt»-mærke; neutralt kort når foto mangler. */
  let { id, credit = 'short', eager = false, flush = false, class: cls = '' }: { id: string; credit?: 'short' | 'full'; eager?: boolean; flush?: boolean; class?: string } = $props();
  const v = $derived(idx.variant(id));
  const img = $derived(idx.image(id));
</script>

<figure class={cn('m-0', cls)}>
  {#if img}
    <div class={cn('relative overflow-hidden bg-muted', !flush && 'rounded-lg')}>
      <img
        src={img.asset_path ? import.meta.env.BASE_URL + img.asset_path.replace(/^\//, '') : img.remote_url}
        style:object-position="center {Math.round((img.focus_y ?? 0.55) * 100)}%"
        referrerpolicy="no-referrer"
        alt={img.alt_da}
        width="960"
        height="540"
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        class="aspect-video w-full object-cover"
      />
      {#if img.illustrative}
        <span class="absolute top-3 left-3 rounded-full bg-card/90 px-2.5 py-0.5 text-xs font-semibold text-foreground">Illustrativt foto</span>
      {/if}
    </div>
    <figcaption class={cn('mt-1 truncate text-xs leading-4 text-muted-foreground', flush && 'px-6 max-sm:px-4')} title="Foto: {img.attribution} · {img.rights}">
      {#if credit === 'full'}
        Foto: {img.attribution} ·
        {#if img.license_url}<a href={img.license_url} rel="noopener noreferrer license">{img.rights}</a>{:else}{img.rights}{/if}
        {#if img.source_url}· <a href={img.source_url} rel="noopener noreferrer">Wikimedia Commons</a>{/if}
        {#if img.illustrative}· Viser modellen; kan afvige fra den konkrete variant.{/if}
      {:else}
        Foto: {img.attribution} · {img.rights}
      {/if}
    </figcaption>
  {:else}
    <div
      class={cn('flex aspect-video flex-col items-center justify-center gap-2 bg-muted text-sm font-semibold text-foreground', flush ? '' : 'rounded-lg')}
      role="img"
      aria-label="Intet billede tilgængeligt for {v ? variantName(v) : id}"
    >
      <Car class="size-7 text-muted-foreground" aria-hidden="true" />
      Billede mangler
    </div>
  {/if}
</figure>
