<script lang="ts">
  import { app, catalog } from '../lib/state.svelte';
  let confirmed = $state(false);
</script>

<h1>Dækning, kilder og privatliv</h1>
<h2>Katalogets dækning</h2>
<div class="card">
  <p><strong>Katalogversion:</strong> {catalog.catalog_version} · <strong>Kildedato:</strong> {catalog.coverage.source_date}</p>
  <p><strong>Gennemgåede mærker:</strong> {catalog.coverage.brands_reviewed.length ? catalog.coverage.brands_reviewed.join(', ') : 'ingen endnu'}</p>
  <p>{catalog.coverage.brands_missing_note}</p>
  <h3>Væsentlige huller</h3>
  <ul>{#each catalog.coverage.gaps as g}<li>{g}</li>{/each}</ul>
  <p class="small muted">{catalog.variants.length} varianter, {catalog.observations.length} observationer.</p>
</div>

<h2>Kilder</h2>
<div class="scroll"><table>
  <thead><tr><th>Udgiver</th><th>Type</th><th>Brug</th><th>Kontrolleret</th><th>Omfang</th></tr></thead>
  <tbody>{#each catalog.sources as s}<tr><td><a href={s.url} rel="noopener noreferrer">{s.publisher}</a></td><td>{s.kind}</td><td>{s.reuse_status}</td><td>{s.verified_on}</td><td>{s.scope}</td></tr>{/each}</tbody>
</table></div>

<h2>Evidenstyper</h2>
<ul>
  <li><strong>Fabriksoplysning</strong> – fra importør eller producent.</li>
  <li><strong>Uafhængig måling</strong> – fra en test med angivne betingelser.</li>
  <li><strong>Estimat</strong> – beregnet eller overført; forskelle angives.</li>
  <li><strong>Demodata</strong> – fiktive eksempeldata til prototypen.</li>
</ul>

<h2>Privatliv</h2>
<p>Ingen konti, ingen brugersporing og ingen annoncer. Din profil, dit budget og din nuværende bil gemmes kun i denne browser (LocalStorage) og sendes aldrig i delingslinks. Hosten kan føre almindelig serverlog (fx IP-adresse og tidspunkt) efter sin egen standard. Anbefalinger påvirkes aldrig af betalte placeringer.</p>
{#if app.storage !== 'ok'}
  <p class="banner" role="alert">Lokal lagring er {app.storage === 'full' ? 'fuld' : 'blokeret'}. Din profil kan ikke gemmes; den gælder kun, til du lukker siden.</p>
{/if}
<div class="row">
  {#if !confirmed}
    <button class="btn" onclick={() => (confirmed = true)}>Slet min gemte profil</button>
  {:else}
    <span>Er du sikker?</span>
    <button class="btn primary" onclick={() => { app.resetProfile(); confirmed = false; }}>Ja, slet</button>
    <button class="btn" onclick={() => (confirmed = false)}>Annullér</button>
  {/if}
</div>
