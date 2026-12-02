<script lang="ts">
  import type { Snippet } from 'svelte';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import Info from '@lucide/svelte/icons/info';
  import * as Alert from '$lib/components/ui/alert';
  import X from '@lucide/svelte/icons/x';
  import { Button } from '$lib/components/ui/button';
  import { cn } from '$lib/utils';

  // Advarsel (demodata, lagring, usikker rangering) eller info (katalogets dækning). Kalderen styrer rollen.
  interface Props {
    title?: string;
    tone?: 'warning' | 'info';
    role?: 'note' | 'alert' | 'status';
    class?: string;
    children: Snippet;
    /** Viser en lukkeknap øverst til højre. */
    ondismiss?: () => void;
  }
  let { title, tone = 'warning', role = 'note', class: cls = '', children, ondismiss }: Props = $props();
</script>

<Alert.Root {role} variant={tone} class={cn('text-sm [&_a]:font-semibold [&_a]:text-current', ondismiss && 'relative pr-12', cls)}>
  {#if tone === 'info'}<Info aria-hidden="true" />{:else}<TriangleAlert aria-hidden="true" />{/if}
  {#if title}<Alert.Title class="font-semibold">{title}</Alert.Title>{/if}
  <Alert.Description>{@render children()}</Alert.Description>
  {#if ondismiss}<Button variant="ghost" size="icon-sm" class="absolute top-2 right-2 text-current" onclick={ondismiss} aria-label="Luk"><X /></Button>{/if}
</Alert.Root>
