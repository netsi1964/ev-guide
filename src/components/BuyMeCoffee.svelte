<script lang="ts">
  import Coffee from '@lucide/svelte/icons/coffee';
  import { cn } from '$lib/utils';

  // Støt projektet – samme link som på netsi.dk. Tegnet i appen (ikke Buy Me a Coffees billede), så knappen
  // også virker i Artifact'en, der ikke henter billeder fra andre domæner.
  // Kun kaffekoppen vises; teksten glider ud ved hover og tastaturfokus. Teksten er altid i DOM'en, så
  // skærmlæsere læser «Buy me a coffee» – den er bare klippet visuelt.
  let { class: cls = '' }: { class?: string } = $props();
</script>

<a
  href="https://www.buymeacoffee.com/netsi1964"
  target="_blank"
  rel="noopener noreferrer"
  class={cn(
    'bmc group inline-flex h-11 min-w-11 shrink-0 items-center justify-center rounded-full bg-[#FFDD00] px-3 text-sm font-semibold whitespace-nowrap text-[#000000] no-underline shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    cls,
  )}
>
  <Coffee class="bmc-cup size-5 shrink-0" aria-hidden="true" />
  <span class="bmc-label">Buy me a coffee</span>
  <span class="sr-only"> (åbner i et nyt vindue)</span>
</a>

<style>
  .bmc-label {
    display: inline-block;
    max-width: 0;
    overflow: hidden;
    opacity: 0;
    margin-left: 0;
    transition:
      max-width 320ms cubic-bezier(0.2, 0.8, 0.2, 1),
      opacity 200ms ease,
      margin-left 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .bmc:hover .bmc-label,
  .bmc:focus-visible .bmc-label {
    max-width: 12rem;
    opacity: 1;
    margin-left: 0.5rem;
  }
  .bmc:hover :global(.bmc-cup) {
    animation: bmc-steam 600ms ease-in-out;
  }
  @keyframes bmc-steam {
    0%,
    100% {
      transform: rotate(0);
    }
    30% {
      transform: rotate(-12deg);
    }
    60% {
      transform: rotate(8deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .bmc-label {
      transition: none;
    }
    .bmc:hover :global(.bmc-cup) {
      animation: none;
    }
  }
</style>
