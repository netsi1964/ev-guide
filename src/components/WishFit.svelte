<script lang="ts" module>
  import type { CatalogIndex } from '../lib/catalog';
  import type { Wish } from '../lib/types';

  /** pass/fail for varianten; pass-model/fail-model når kun en værdi for hele modellen kan afgøre det; unknown ellers. */
  export type Fit = 'pass' | 'fail' | 'pass-model' | 'fail-model' | 'unknown';

  export function fitFor(idx: CatalogIndex, id: string, w: Wish, today: string): Fit {
    const strict = idx.evaluate(id, w, today).verdict;
    if (strict !== 'unknown') return strict;
    const loose = idx.evaluate(id, w, today, { modelLevel: true }).verdict;
    return loose === 'pass' ? 'pass-model' : loose === 'fail' ? 'fail-model' : 'unknown';
  }
</script>

<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import X from '@lucide/svelte/icons/x';
  import CircleHelp from '@lucide/svelte/icons/circle-help';
  import { cn } from '$lib/utils';

  // Viser, hvordan en egenskab matcher ét krav eller ønske fra brugerens profil.
  let { wish, hard, fit }: { wish: Wish; hard: boolean; fit: Fit } = $props();
  const kind = $derived(hard ? 'krav' : 'ønske');
  const text = $derived(
    fit === 'pass' ? `Opfylder dit ${kind}` :
    fit === 'pass-model' ? `Opfylder dit ${kind} (værdi for modellen)` :
    fit === 'fail' ? `Opfylder ikke dit ${kind}` :
    fit === 'fail-model' ? `Opfylder ikke dit ${kind} (værdi for modellen)` :
    `Kan ikke afgøre dit ${kind}`,
  );
  const tone = $derived(
    fit === 'pass' ? 'bg-success-bg text-success-foreground border-success/40' :
    fit === 'pass-model' ? 'bg-success-bg/60 text-success-foreground border-success/30' :
    fit.startsWith('fail') ? (hard ? 'bg-destructive-container text-destructive border-destructive/40' : 'bg-warning-bg text-warning-foreground border-warning-border') :
    'bg-unknown text-unknown-foreground border-border',
  );
</script>

<p class={cn('m-0 inline-flex items-start gap-1.5 rounded-md border px-2 py-1 text-xs leading-4 font-semibold', tone)}>
  {#if fit.startsWith('pass')}<Check class="mt-px size-3.5 shrink-0" aria-hidden="true" />{:else if fit.startsWith('fail')}<X class="mt-px size-3.5 shrink-0" aria-hidden="true" />{:else}<CircleHelp class="mt-px size-3.5 shrink-0" aria-hidden="true" />{/if}
  <span>{text}: <span class="font-normal">{wish.label_da ?? wish.facet_id}</span></span>
</p>
