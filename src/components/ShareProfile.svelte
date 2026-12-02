<script lang="ts">
  import Link from '@lucide/svelte/icons/link';
  import Upload from '@lucide/svelte/icons/upload';
  import { Button } from '$lib/components/ui/button';
  import { Label } from '$lib/components/ui/label';
  import { app } from '../lib/state.svelte';
  import { decodeProfile, encodeProfile, profileLink } from '../lib/shareProfile';
  import type { Profile } from '../lib/types';
  import CopyTextarea from './CopyTextarea.svelte';

  // Del og indlæs profil som kode/link. Intet gemmes andre steder end i koden; indlæsning kræver en bekræftelse.
  const ARTIFACT = import.meta.env.MODE === 'artifact';
  let code = $state('');
  let linkStatus = $state('');
  let input = $state('');
  let pending = $state<Profile | null>(null);
  let message = $state<{ ok: boolean; text: string } | null>(null);

  $effect(() => {
    const p = $state.snapshot(app.profile) as Profile;
    encodeProfile(p).then((c) => (code = c));
  });

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(profileLink(code));
      linkStatus = 'Linket er kopieret.';
    } catch {
      linkStatus = 'Browseren tillod ikke kopiering – brug profilkoden nedenfor.';
    }
  }
  async function check() {
    message = null;
    try {
      pending = await decodeProfile(input);
    } catch (e) {
      pending = null;
      message = { ok: false, text: (e as Error).message };
    }
  }
  function load() {
    if (!pending) return;
    app.profile = pending;
    app.save();
    pending = null;
    input = '';
    message = { ok: true, text: 'Profilen er indlæst og gemt i denne browser.' };
  }
</script>

<div class="grid gap-6 md:grid-cols-2">
  <section aria-labelledby="share-h" class="grid content-start gap-3">
    <h3 id="share-h" class="m-0 flex items-center gap-2 text-base font-semibold"><Link class="size-4" aria-hidden="true" /> Del min profil</h3>
    <p class="m-0 text-sm text-muted-foreground">Koden indeholder hele din profil – kørsel, opladning, budget, krav og ønsker. Den gemmes ingen steder; den findes kun der, hvor du sender den.</p>
    {#if !ARTIFACT}
      <div class="flex flex-wrap items-center gap-2">
        <Button variant="outline" onclick={copyLink} disabled={!code}><Link aria-hidden="true" /> Kopiér delingslink</Button>
        <span class="text-sm text-muted-foreground" role="status">{linkStatus}</span>
      </div>
    {/if}
    {#if code}<CopyTextarea label="Profilkode" value={code} class="h-24 break-all" />{/if}
  </section>

  <section aria-labelledby="import-h" class="grid content-start gap-3">
    <h3 id="import-h" class="m-0 flex items-center gap-2 text-base font-semibold"><Upload class="size-4" aria-hidden="true" /> Indlæs en profil</h3>
    <Label for="import-code" class="text-sm font-normal text-muted-foreground">Indsæt en profilkode (starter med «EG1.») eller et delingslink.</Label>
    <textarea id="import-code" bind:value={input} class="h-24 w-full rounded-md border border-input bg-card p-3 font-mono text-xs break-all" placeholder="EG1.…"></textarea>
    {#if pending}
      <div class="grid gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-foreground" role="alert">
        <p class="m-0">Det erstatter din nuværende profil i denne browser.</p>
        <div class="flex flex-wrap gap-2">
          <Button size="sm" onclick={load}>Erstat min profil</Button>
          <Button size="sm" variant="outline" onclick={() => (pending = null)}>Annullér</Button>
        </div>
      </div>
    {:else}
      <Button variant="outline" class="justify-self-start" onclick={check} disabled={!input.trim()}>Indlæs profil</Button>
    {/if}
    {#if message}<p class="m-0 text-sm {message.ok ? 'text-success' : 'text-destructive'}" role="status">{message.text}</p>{/if}
  </section>
</div>
