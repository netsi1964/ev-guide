<script lang="ts">
  import { catalog } from '../lib/state.svelte';
</script>

<section class="hero">
  <h1>Find den rigtige elbil til din hverdag</h1>
  <p class="muted">Vælg ud fra din kørsel, din opladning og din økonomi. Alle anbefalinger kan efterprøves med kilder og antagelser.</p>
  <div class="actions">
    <a class="btn primary" href="/find">Find min bil</a>
    <a class="btn" href="/explore">Udforsk biler</a>
  </div>
</section>

<h2>Inspiration</h2>
<div class="grid">
  {#each catalog.inspirations as i}
    <a class="card" href="/inspiration?i={i.inspiration_id}" style="text-decoration:none;color:inherit">
      <div class="thumb" aria-hidden="true">Illustration</div>
      <strong>{i.title_da}</strong>
      <p class="small muted" style="margin:.3rem 0 0">{i.rationale_da}</p>
    </a>
  {/each}
</div>
<p class="small muted" style="margin-top:2rem">Ingen konti, ingen sporing. Din profil og økonomi gemmes kun på din egen enhed.</p>
