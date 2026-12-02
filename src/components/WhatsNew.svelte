<script lang="ts" module>
  import changelog from '../../CHANGELOG.md?raw';

  /** Den nyeste version i CHANGELOG.md: overskrift og punkter (fed tekst før kolon bliver en etiket). */
  export function latestRelease(md: string) {
    const parts = md.split(/^## /m).slice(1);
    if (!parts.length) return null;
    const [head, ...lines] = parts[0].split('\n');
    const items = lines
      .filter((l) => l.startsWith('- '))
      .map((l) => l.slice(2).replace(/`/g, ''))
      .map((l) => {
        const m = l.match(/^\*\*(.+?)\*\*:?\s*(.*)$/);
        return m ? { label: m[1].replace(/:$/, ''), text: m[2].replace(/\*\*/g, '') } : { label: '', text: l.replace(/\*\*/g, '') };
      });
    return { title: head.trim(), items };
  }
  export const release = latestRelease(changelog);
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import X from '@lucide/svelte/icons/x';
  import { Button } from '$lib/components/ui/button';

  // «Nyt i version X» nederst til højre, én gang pr. ny version. Kan åbnes igen fra versionsnummeret i bunden.
  const SEEN = 'elbil-guide:seen-version';
  const DISCLAIMER = 'elbil-guide:disclaimer-accepted:v1';
  let { open = $bindable(false) }: { open?: boolean } = $props();

  const read = (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  };
  function close() {
    open = false;
    try {
      localStorage.setItem(SEEN, __APP_VERSION__);
    } catch {
      /* lageret er blokeret – popup'en vises så igen næste gang */
    }
  }
  onMount(() => {
    // Vent, til ansvarsfraskrivelsen er accepteret, så de to ikke står oven i hinanden.
    const t = setInterval(() => {
      if (read(DISCLAIMER) && read(SEEN) !== __APP_VERSION__ && release) {
        open = true;
        clearInterval(t);
      }
    }, 1500);
    return () => clearInterval(t);
  });
</script>

{#if open && release}
  <aside
    aria-labelledby="whatsnew-h"
    class="whatsnew fixed right-4 bottom-4 z-50 w-[min(26rem,calc(100vw-2rem))] rounded-lg border bg-card p-5 text-card-foreground shadow-xl shadow-foreground/10 max-sm:bottom-24"
  >
    <div class="flex items-start justify-between gap-3">
      <h2 id="whatsnew-h" class="m-0 flex items-center gap-2 text-base font-semibold"><Sparkles class="size-5 text-primary" aria-hidden="true" /> Nyt i version {__APP_VERSION__}</h2>
      <Button variant="ghost" size="icon-sm" onclick={close} aria-label="Luk"><X /></Button>
    </div>
    <ul class="mt-3 mb-4 grid max-h-[50vh] list-none gap-2 overflow-y-auto p-0 text-sm">
      {#each release.items as it}
        <li class="leading-5">{#if it.label}<strong>{it.label}:</strong>{' '}{/if}{it.text}</li>
      {/each}
    </ul>
    <Button size="sm" onclick={close}>Fint, tak</Button>
  </aside>
{/if}

<style>
  .whatsnew {
    animation: whatsnew-in 420ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @keyframes whatsnew-in {
    from {
      opacity: 0;
      transform: translateY(24px) scale(0.98);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .whatsnew {
      animation: none;
    }
  }
</style>
