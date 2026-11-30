<script lang="ts">
  import type { Snippet } from 'svelte';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import * as Collapsible from '$lib/components/ui/collapsible';
  import { cn } from '$lib/utils';

  // Fold-ud-sektion. small: lille primærfarvet link («Hvad betyder det?»); large: fuld bredde med pil til højre.
  interface Props {
    label: string;
    open?: boolean;
    small?: boolean;
    large?: boolean;
    class?: string;
    children: Snippet;
  }
  let { label, open = $bindable(false), small = false, large = false, class: cls = '', children }: Props = $props();
</script>

<Collapsible.Root bind:open class={cls}>
  {#if large}
    <Collapsible.Trigger class="group flex min-h-11 w-full items-center justify-between gap-3 rounded-md text-left text-sm font-semibold text-foreground hover:text-primary">
      {label}
      <ChevronDown class="size-4 shrink-0 transition-transform duration-200 group-data-open:rotate-180" aria-hidden="true" />
    </Collapsible.Trigger>
  {:else}
    <Collapsible.Trigger
      class={cn(
        'group inline-flex min-h-8 items-center gap-1 rounded-sm text-left font-semibold hover:underline',
        small ? 'text-xs text-primary' : 'text-sm text-foreground'
      )}
    >
      <ChevronRight class="size-3.5 shrink-0 transition-transform duration-200 group-data-open:rotate-90" aria-hidden="true" />
      {label}
    </Collapsible.Trigger>
  {/if}
  <Collapsible.Content class="pt-1">{@render children()}</Collapsible.Content>
</Collapsible.Root>
