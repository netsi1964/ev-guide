<script lang="ts">
  import template from '../../prompts/compare-prompt.md?raw';
  import { app, catalog, idx, today } from '../lib/state.svelte';
  import { MAX_URL_LENGTH, chatGptUrl, comparePayload, fillComparePrompt } from '../lib/comparePrompt';
  import ExternalLink from '@lucide/svelte/icons/external-link';
  import ClipboardCheck from '@lucide/svelte/icons/clipboard-check';
  import * as Alert from '$lib/components/ui/alert';
  import { Button } from '$lib/components/ui/button';
  import { Checkbox } from '$lib/components/ui/checkbox';
  import { Label } from '$lib/components/ui/label';
  import Explain from './Explain.svelte';

  /** Åbner ChatGPT med en færdig prompt om de valgte varianter. Profilen sendes kun med, hvis brugeren vælger det. */
  let { ids }: { ids: string[] } = $props();
  let withProfile = $state(false);
  let outcome = $state<'idle' | 'copied' | 'copy_failed'>('idle');

  const prompt = $derived.by(() => {
    const p = comparePayload(idx, ids, app.profile, today);
    return fillComparePrompt(template, { catalogVersion: catalog.catalog_version, today, cars: p.cars, sources: p.sources, profile: withProfile ? p.profile : null });
  });
  const url = $derived(chatGptUrl(prompt));
  const tooLong = $derived(url.length > MAX_URL_LENGTH);

  // Et rigtigt link (ikke window.open), så knappen også virker i sandkasser som en Claude-Artifact.
  // Er prompten for lang, kopieres den i samme klik, mens linket åbner en tom ChatGPT.
  function onclick() {
    if (!tooLong) {
      outcome = 'idle';
      return;
    }
    try {
      navigator.clipboard.writeText(prompt).then(
        () => (outcome = 'copied'),
        () => (outcome = 'copy_failed')
      );
    } catch {
      outcome = 'copy_failed';
    }
  }
</script>

<section aria-labelledby="ask-ai" class="mt-4 space-y-3">
  <h2 id="ask-ai">Få en second opinion</h2>
  <p class="text-sm text-muted-foreground">ChatGPT får bilernes data fra kataloget (med evidenstype og kilde) og bliver bedt om at kommentere forskellene, usikkerhederne og næste skridt – på dansk og uden at finde på tal. Svaret er ikke en del af Elbil-guiden; kontrollér det mod tabellen.</p>
  <div class="flex items-start gap-2">
    <Checkbox id="ask-profile" bind:checked={withProfile} class="mt-0.5" />
    <Label for="ask-profile" class="block font-normal">Send min profil med (kørsel, opladning, krav og ønsker). <span class="text-muted-foreground">Ellers sendes kun bildata.</span></Label>
  </div>
  <div class="flex flex-wrap items-center gap-3">
    <Button href={tooLong ? 'https://chatgpt.com/' : url} target="_blank" rel="noopener noreferrer" {onclick}><ExternalLink aria-hidden="true" /> Åbn sammenligning i ChatGPT</Button>
    {#if tooLong}<span class="text-sm text-muted-foreground">Prompten er for lang til et link og kopieres i stedet.</span>{/if}
  </div>

  {#if outcome === 'copied'}
    <Alert.Root role="status">
      <ClipboardCheck aria-hidden="true" />
      <Alert.Title>Prompten er kopieret – sæt den ind i ChatGPT</Alert.Title>
      <Alert.Description>
        <ol class="mt-1 list-decimal pl-5">
          <li>Gå til fanen med ChatGPT, der lige er åbnet (eller åbn <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">chatgpt.com</a>).</li>
          <li>Klik i tekstfeltet «Spørg om hvad som helst».</li>
          <li>Sæt ind med <kbd>⌘</kbd>+<kbd>V</kbd> på Mac eller <kbd>Ctrl</kbd>+<kbd>V</kbd> på Windows, og tryk Enter.</li>
        </ol>
      </Alert.Description>
    </Alert.Root>
  {:else if outcome === 'copy_failed'}
    <Alert.Root role="alert">
      <Alert.Title>Browseren tillod ikke kopiering</Alert.Title>
      <Alert.Description>Markér teksten nedenfor (klik i feltet og tryk <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>A</kbd>), kopiér den med <kbd>⌘</kbd>/<kbd>Ctrl</kbd>+<kbd>C</kbd>, og sæt den ind i ChatGPT.</Alert.Description>
    </Alert.Root>
  {/if}

  <Explain label="Se prompten, der sendes" small open={outcome === 'copy_failed'}>
    <textarea readonly aria-label="Prompt til ChatGPT" class="h-64 w-full rounded-md border bg-card p-2 font-mono text-xs" value={prompt}></textarea>
  </Explain>
</section>
