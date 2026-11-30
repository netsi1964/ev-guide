<script lang="ts">
  import { idx } from '../lib/state.svelte';
  import { variantName } from '../lib/catalog';
  import { cn } from '$lib/utils';

  /** Bilfoto med reserveret størrelse (16:9), kreditering og «illustrativt»-mærke; neutralt kort når foto mangler. */
  let { id, credit = 'short', eager = false, class: cls = '' }: { id: string; credit?: 'short' | 'full'; eager?: boolean; class?: string } = $props();
  const v = $derived(idx.variant(id));
  const img = $derived(idx.image(id));
</script>

<figure class={cn('m-0', cls)}>
  {#if img}
    <div class="relative overflow-hidden rounded-lg bg-muted">
      <img
        src={import.meta.env.BASE_URL + img.asset_path.replace(/^\//, '')}
        alt={img.alt_da}
        width="960"
        height="540"
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        class="aspect-video w-full object-cover"
      />
      {#if img.illustrative}
        <span class="absolute top-2 left-2 rounded-md bg-background/85 px-1.5 py-0.5 text-[11px] font-medium text-foreground backdrop-blur">Illustrativt foto</span>
      {/if}
    </div>
    <figcaption class="mt-1 truncate text-[11px] leading-tight text-muted-foreground" title="Foto: {img.attribution} · {img.rights}">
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
      class="grid aspect-video place-items-center rounded-lg bg-[repeating-linear-gradient(45deg,var(--muted),var(--muted)_10px,var(--background)_10px,var(--background)_20px)] text-xs text-muted-foreground"
      role="img"
      aria-label="Intet billede tilgængeligt for {v ? variantName(v) : id}"
    >
      Billede mangler
    </div>
  {/if}
</figure>
