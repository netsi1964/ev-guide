<script lang="ts">
  import { onMount } from 'svelte';
  import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle } from '@ui-sdk/svelte/alert-dialog';
  import { buttonVariants } from '$lib/components/ui/button';
  import DisclaimerText from './DisclaimerText.svelte';

  // Accepten gemmes lokalt; er lagring blokeret, vises dialogen ved hvert besøg.
  const KEY = 'elbil-guide:disclaimer-accepted:v1';
  let open = $state(false);

  onMount(() => {
    try {
      open = localStorage.getItem(KEY) !== '1';
    } catch {
      open = true;
    }
  });

  function accept() {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* lokal lagring kan være blokeret */
    }
  }
</script>

<AlertDialog bind:open dismissible={false} onOpenChange={(o, d) => !o && d.returnValue === 'confirm' && accept()}>
  <AlertDialogBackdrop class="fixed inset-0 bg-[#0b1c30]/50" />
  <AlertDialogContent class="fixed top-1/2 left-1/2 m-0 w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg border bg-card p-4 text-card-foreground shadow-xl outline-none sm:p-6">
    <div class="space-y-4">
      <AlertDialogTitle class="mt-0 font-serif text-[26px] leading-[34px] font-bold">Før du bruger Elbil-guiden</AlertDialogTitle>
      <AlertDialogDescription class="text-sm text-muted-foreground">Elbil-guiden er et gratis hjælpeværktøj. Læs og acceptér følgende:</AlertDialogDescription>
      <div class="text-sm"><DisclaimerText /></div>
      <div class="flex flex-wrap items-center justify-end gap-3">
        <span class="mr-auto text-xs text-muted-foreground">Teksten kan altid læses igen under «Dækning og kilder».</span>
        <AlertDialogClose value="confirm" class={buttonVariants()}>Jeg forstår og accepterer</AlertDialogClose>
      </div>
    </div>
  </AlertDialogContent>
</AlertDialog>
