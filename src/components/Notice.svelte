<script lang="ts">
  import type { Snippet } from 'svelte';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import * as Alert from '$lib/components/ui/alert';
  import { cn } from '$lib/utils';

  /** Advarselsbanner (demodata, udløbne priser, lagring). Rolle styres af kalderen: 'note' er standard, 'alert' kun ved fejl. */
  let { title, role = 'note', class: cls = '', children }: { title?: string; role?: 'note' | 'alert' | 'status'; class?: string; children: Snippet } = $props();
</script>

<Alert.Root {role} class={cn('border-warning-border bg-warning-bg text-warning text-sm', cls)}>
  <TriangleAlert aria-hidden="true" />
  {#if title}<Alert.Title class="font-semibold">{title}</Alert.Title>{/if}
  <Alert.Description class="text-warning [&_a]:text-warning [&_a]:underline">{@render children()}</Alert.Description>
</Alert.Root>
