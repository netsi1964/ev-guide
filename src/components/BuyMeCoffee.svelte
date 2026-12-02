<script lang="ts">
  import Coffee from '@lucide/svelte/icons/coffee';
  import { cn } from '$lib/utils';

  // Støt projektet – samme link som på netsi.dk. Tegnet i appen (ikke Buy Me a Coffees billede), så knappen
  // også virker i Artifact'en, der ikke henter billeder fra andre domæner.
  let { class: cls = '' }: { class?: string } = $props();
</script>

<a
  href="https://www.buymeacoffee.com/netsi1964"
  target="_blank"
  rel="noopener noreferrer"
  class={cn(
    'inline-flex min-h-11 items-center gap-2 rounded-md bg-[#FFDD00] px-4 text-sm font-semibold text-[#000000] no-underline shadow-sm transition-transform hover:-translate-y-px hover:shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    cls,
  )}
>
  <Coffee class="size-4" aria-hidden="true" /> Buy me a coffee
</a>
