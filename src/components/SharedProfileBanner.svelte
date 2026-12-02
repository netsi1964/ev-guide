<script lang="ts">
  import { onMount } from 'svelte';
  import { Button } from '$lib/components/ui/button';
  import { app } from '../lib/state.svelte';
  import { decodeProfile, LINK_KEY } from '../lib/shareProfile';
  import type { Profile } from '../lib/types';

  // Åbner man et delingslink (#profil=…), spørges man, før profilen erstatter ens egen. Fragmentet fjernes bagefter.
  let shared = $state<Profile | null>(null);
  let error = $state('');

  function clearHash() {
    history.replaceState(history.state, '', location.pathname + location.search);
  }
  onMount(() => {
    if (import.meta.env.MODE === 'artifact' || !location.hash.startsWith(`#${LINK_KEY}=`)) return;
    decodeProfile(location.hash).then(
      (p) => (shared = p),
      (e) => {
        error = (e as Error).message;
        clearHash();
      },
    );
  });
  function accept() {
    if (shared) {
      app.profile = shared;
      app.save();
    }
    shared = null;
    clearHash();
  }
  function decline() {
    shared = null;
    clearHash();
  }
</script>

{#if shared}
  <div class="border-b border-primary/30 bg-surface-low" role="region" aria-label="Delt profil">
    <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm lg:px-8">
      <p class="m-0"><strong>Du har åbnet en delt profil.</strong> Vil du indlæse den? Den erstatter din egen profil i denne browser.</p>
      <div class="flex gap-2">
        <Button size="sm" onclick={accept}>Indlæs profilen</Button>
        <Button size="sm" variant="outline" onclick={decline}>Nej tak</Button>
      </div>
    </div>
  </div>
{:else if error}
  <div class="border-b bg-warning-bg text-warning-foreground" role="alert">
    <p class="mx-auto my-0 max-w-7xl px-4 py-3 text-sm lg:px-8">Den delte profil kunne ikke indlæses: {error}</p>
  </div>
{/if}
