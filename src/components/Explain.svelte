<script lang="ts">
  import type { Snippet } from 'svelte';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import * as Collapsible from '$lib/components/ui/collapsible';
  import { cn } from '$lib/utils';

  /** Fold-ud-sektion (bits-ui Collapsible) med tilgængelig knap og aria-expanded. */
  let { label, open = $bindable(false), small = false, class: cls = '', children }: { label: string; open?: boolean; small?: boolean; class?: string; children: Snippet } = $props();
</script>

<Collapsible.Root bind:open class={cls}>
  <Collapsible.Trigger
    class={cn(
      'group inline-flex min-h-8 items-center gap-1 rounded-md text-left font-medium hover:text-primary',
      small ? 'text-muted-foreground text-sm' : 'text-foreground'
    )}
  >
    <ChevronRight class="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-90" aria-hidden="true" />
    {label}
  </Collapsible.Trigger>
  <Collapsible.Content class="pt-1">{@render children()}</Collapsible.Content>
</Collapsible.Root>
