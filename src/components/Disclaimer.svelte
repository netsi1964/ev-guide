<script lang="ts">
  import { onMount } from 'svelte';
  import { Button } from '$lib/components/ui/button';
  import DisclaimerText from './DisclaimerText.svelte';

  /** Vises ved første besøg og skal accepteres. Accepten gemmes lokalt; er lagring blokeret, vises den ved hvert besøg. */
  const KEY = 'elbil-guide:disclaimer-accepted:v1';
  let dialog: HTMLDialogElement;

  onMount(() => {
    let accepted = false;
    try {
      accepted = localStorage.getItem(KEY) === '1';
    } catch {
      /* lokal lagring kan være blokeret */
    }
    if (!accepted) dialog.showModal();
  });

  function accept() {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* ignoreres */
    }
    dialog.close();
  }
</script>

<dialog
  bind:this={dialog}
  aria-labelledby="disclaimer-title"
  oncancel={(e) => e.preventDefault()}
  class="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-xl border bg-card p-0 text-card-foreground shadow-xl backdrop:bg-foreground/40"
>
  <div class="space-y-4 p-5 sm:p-6">
    <h2 id="disclaimer-title" class="mt-0">Før du bruger Elbil-guiden</h2>
    <p class="text-sm text-muted-foreground">Elbil-guiden er et gratis hjælpeværktøj. Læs og acceptér følgende:</p>
    <div class="text-sm"><DisclaimerText /></div>
    <div class="flex flex-wrap items-center justify-end gap-3">
      <span class="mr-auto text-xs text-muted-foreground">Teksten kan altid læses igen under «Dækning og kilder».</span>
      <Button onclick={accept} autofocus>Jeg forstår og accepterer</Button>
    </div>
  </div>
</dialog>
