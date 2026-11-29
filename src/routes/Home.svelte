<script lang="ts">
  import { catalog } from '../lib/state.svelte';
  const icons: Record<string, string> = { 'uden-egen-lader': '🔌', 'familie-bagsaede': '👨‍👩‍👧', hundebur: '🐕', 'langtur-campingvogn': '🏕️' };
</script>

<section class="hero">
  <h1>Find den rigtige elbil til din hverdag</h1>
  <p class="banner" role="note">{catalog.coverage.brands_missing_note} <a href="/about">Se dækning og kilder</a></p>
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
      <div class="tile" aria-hidden="true">{icons[i.inspiration_id] ?? '🚗'}</div>
      <strong>{i.title_da}</strong>
      <p class="small muted" style="margin:.3rem 0 0">{i.rationale_da}</p>
    </a>
  {/each}
</div>
<p class="small muted" style="margin-top:2rem">Ingen konti, ingen sporing. Din profil og økonomi gemmes kun på din egen enhed.</p>
