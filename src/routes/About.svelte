<script lang="ts">
  import { app, catalog } from '../lib/state.svelte';
  import * as Card from '$lib/components/ui/card';
  import * as Table from '$lib/components/ui/table';
  import { Button } from '$lib/components/ui/button';
  import Notice from '../components/Notice.svelte';
  import DisclaimerText from '../components/DisclaimerText.svelte';
  import Evidence from '../components/Evidence.svelte';
  import Unknown from '../components/Unknown.svelte';
  import ShareProfile from '../components/ShareProfile.svelte';
  import PriceSource from '../components/PriceSource.svelte';
  let confirmed = $state(false);
</script>

<div class="mx-auto max-w-5xl">
<h1>Dækning, kilder, ansvar og privatliv</h1>
<h2>Ansvarsfraskrivelse</h2>
<Card.Root class="text-base">
  <Card.Content><DisclaimerText /></Card.Content>
</Card.Root>

<h2>Katalogets dækning</h2>
<Card.Root class="text-base">
  <Card.Content>
    <p><strong>Katalogversion:</strong> {catalog.catalog_version} · <strong>Data opdateret:</strong> {catalog.generated_at.slice(0, 10)}</p>
    <p><strong>Gennemgåede mærker:</strong> {catalog.coverage.brands_reviewed.length ? catalog.coverage.brands_reviewed.join(', ') : 'ingen endnu'}</p>
    <p>{catalog.coverage.brands_missing_note.replace('{brands}', String(new Set(catalog.variants.map((v) => v.brand)).size)).replace('{variants}', catalog.variants.length.toLocaleString('da-DK'))}</p>
    <h3>Væsentlige huller</h3>
    <ul>{#each catalog.coverage.gaps as g}<li>{g}</li>{/each}</ul>
    <p class="text-sm text-muted-foreground">{catalog.variants.length} varianter, {catalog.observations.length} observationer.</p>
  </Card.Content>
</Card.Root>

<h2>Kilder</h2>
<Card.Root class="py-0">
  <Table.Root>
    <Table.Header class="bg-muted/60">
      <Table.Row><Table.Head>Udgiver</Table.Head><Table.Head>Type</Table.Head><Table.Head>Brug</Table.Head><Table.Head>Kontrolleret</Table.Head><Table.Head>Omfang</Table.Head></Table.Row>
    </Table.Header>
    <Table.Body>
      {#each catalog.sources as s}
        <Table.Row>
          <Table.Cell><a href={s.url} rel="noopener noreferrer">{s.publisher}</a></Table.Cell>
          <Table.Cell>{s.kind}</Table.Cell>
          <Table.Cell>{s.reuse_status}</Table.Cell>
          <Table.Cell>{s.verified_on}</Table.Cell>
          <Table.Cell class="min-w-64 whitespace-normal">{s.scope}</Table.Cell>
        </Table.Row>
      {/each}
    </Table.Body>
  </Table.Root>
</Card.Root>

{#if catalog.images.length}
  <h2>Fotokreditering</h2>
  <p class="text-sm text-muted-foreground">Fotos er fra Wikimedia Commons under fri licens. Fotos på modelniveau mærkes «illustrativt», fordi farve, fælge og udstyr kan afvige fra den konkrete variant.</p>
  <ul class="text-sm">
    {#each catalog.images as img}
      <li>{img.alt_da}: {img.attribution} · {#if img.license_url}<a href={img.license_url} rel="noopener noreferrer license">{img.rights}</a>{:else}{img.rights}{/if}{#if img.source_url} · <a href={img.source_url} rel="noopener noreferrer">kilde</a>{/if}</li>
    {/each}
  </ul>
{/if}

<h2>Evidenstyper</h2>
<dl class="m-0 grid gap-3 rounded-lg border bg-card p-6 max-sm:p-4 sm:grid-cols-[auto_1fr] sm:items-center">
  <dt><Evidence kind="factory" /></dt><dd class="m-0">Fra importør eller producent.</dd>
  <dt><Evidence kind="independent" /></dt><dd class="m-0">Fra en test med angivne betingelser.</dd>
  <dt><Evidence kind="estimate" /></dt><dd class="m-0">Beregnet eller overført; forskelle angives.</dd>
  <dt><Evidence kind="demo" /></dt><dd class="m-0">Fiktive eksempeldata til prototypen.</dd>
  <dt><PriceSource publisher="kilde" /></dt><dd class="m-0">En pris, der ikke kommer fra importøren, men fx fra en prisportal, et bilmedie eller en fanside. Bruges kun, når importørens egen pris mangler.</dd>
  <dt><Unknown /></dt><dd class="m-0">Ingen dokumenteret værdi. Ukendt bekræfter aldrig et krav.</dd>
</dl>

<section class="mt-10 rounded-lg border bg-surface-low p-6 max-sm:p-4" aria-labelledby="privacy">
<h2 id="privacy" class="mt-0">Privatliv</h2>
<p>Ingen konti, ingen brugersporing og ingen annoncer. Din profil, dit budget og din nuværende bil gemmes kun i denne browser (LocalStorage) og sendes aldrig i almindelige delingslinks. Vælger du selv at dele din profil, ligger den kun i den profilkode eller det profillink, du sender – den gemmes ingen andre steder. Bruger du «Åbn sammenligning i ChatGPT», sendes bildata til ChatGPT (OpenAI) – og din profil kun, hvis du selv sætter flueben ved det. Hosten kan føre almindelig serverlog (fx IP-adresse og tidspunkt) efter sin egen standard. Anbefalinger påvirkes aldrig af betalte placeringer.</p>
<h3>Del eller indlæs profil</h3>
<ShareProfile />
{#if app.storage !== 'ok'}
  <Notice role="alert" class="my-3">Lokal lagring er {app.storage === 'full' ? 'fuld' : 'blokeret'}. Din profil kan ikke gemmes; den gælder kun, til du lukker siden.</Notice>
{/if}
<div class="flex flex-wrap items-center gap-3">
  {#if !confirmed}
    <Button variant="destructive" onclick={() => (confirmed = true)}>Slet min gemte profil</Button>
  {:else}
    <span>Er du sikker?</span>
    <Button class="bg-destructive text-white hover:bg-destructive/90 dark:text-[#690005]" onclick={() => { app.resetProfile(); confirmed = false; }}>Ja, slet</Button>
    <Button variant="outline" onclick={() => (confirmed = false)}>Annullér</Button>
  {/if}
</div>
</section>
</div>
