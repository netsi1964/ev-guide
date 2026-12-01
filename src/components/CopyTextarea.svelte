<script lang="ts">
  import Copy from '@lucide/svelte/icons/copy';
  import Check from '@lucide/svelte/icons/check';
  import { Button } from '$lib/components/ui/button';
  import { cn } from '$lib/utils';

  // Skrivebeskyttet tekstfelt med kopiér-knap i hjørnet. Kan browseren ikke kopiere, markeres teksten i stedet.
  let { value, label, class: cls = '' }: { value: string; label: string; class?: string } = $props();
  let status = $state<'idle' | 'copied' | 'failed'>('idle');
  let el = $state<HTMLTextAreaElement>();

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      status = 'copied';
      setTimeout(() => (status = 'idle'), 2500);
    } catch {
      status = 'failed';
      el?.focus();
      el?.select();
    }
  }
</script>

<div class="relative">
  <textarea bind:this={el} readonly aria-label={label} class={cn('h-64 w-full rounded-md border border-input bg-card p-3 pr-16 font-mono text-xs sm:pr-32', cls)} {value}></textarea>
  <Button variant="outline" size="sm" class="absolute top-2 right-4 bg-card max-sm:size-11 max-sm:px-0" onclick={copy} aria-label="Kopiér teksten">
    {#if status === 'copied'}<Check aria-hidden="true" />{:else}<Copy aria-hidden="true" />{/if}
    <span class="max-sm:hidden">{status === 'copied' ? 'Kopieret' : 'Kopiér'}</span>
  </Button>
  <p class="sr-only" role="status">{status === 'copied' ? 'Teksten er kopieret.' : status === 'failed' ? 'Browseren tillod ikke kopiering. Teksten er markeret – kopiér med Cmd/Ctrl+C.' : ''}</p>
  {#if status === 'failed'}<p class="mt-1 mb-0 text-xs text-muted-foreground">Browseren tillod ikke kopiering. Teksten er markeret – kopiér med ⌘/Ctrl+C.</p>{/if}
</div>
