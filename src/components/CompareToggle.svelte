<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import Plus from '@lucide/svelte/icons/plus';
  import { Button, type ButtonSize } from '$lib/components/ui/button';
  import { app } from '../lib/state.svelte';

  let { id, size = 'default', wide = false, primary = false }: { id: string; size?: ButtonSize; wide?: boolean; primary?: boolean } = $props();
  const inCompare = $derived(app.compare.includes(id));
  let full = $state(false);
</script>

<Button variant={inCompare ? 'teal' : primary ? 'default' : 'outline'} {size} class={wide ? 'min-w-40 flex-1' : ''} aria-pressed={inCompare} onclick={() => (full = !app.toggleCompare(id))}>
  {#if inCompare}<Check aria-hidden="true" /> I sammenligning{:else}<Plus aria-hidden="true" /> Sammenlign{/if}
</Button>
{#if full}<p role="alert" class="text-sm text-destructive basis-full">Du kan højst sammenligne 3 varianter. Fjern en først.</p>{/if}
