<script lang="ts">
  import type { Snippet } from 'svelte';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import Info from '@lucide/svelte/icons/info';
  import * as Alert from '$lib/components/ui/alert';
  import { cn } from '$lib/utils';

  // Advarsel (demodata, lagring, usikker rangering) eller info (katalogets dækning). Kalderen styrer rollen.
  interface Props {
    title?: string;
    tone?: 'warning' | 'info';
    role?: 'note' | 'alert' | 'status';
    class?: string;
    children: Snippet;
  }
  let { title, tone = 'warning', role = 'note', class: cls = '', children }: Props = $props();
</script>

<Alert.Root {role} variant={tone} class={cn('text-sm [&_a]:font-semibold [&_a]:text-current', cls)}>
  {#if tone === 'info'}<Info aria-hidden="true" />{:else}<TriangleAlert aria-hidden="true" />{/if}
  {#if title}<Alert.Title class="font-semibold">{title}</Alert.Title>{/if}
  <Alert.Description>{@render children()}</Alert.Description>
</Alert.Root>
