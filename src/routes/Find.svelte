<script lang="ts">
  import { app, idx, today } from '../lib/state.svelte';
  import { dkk } from '../lib/catalog';
  import { recommend, type Candidate } from '../lib/recommend';
  import { annualKm, validMix } from '../lib/economics';
  import { WISH_DEFS, defaultProfile, expectedKm } from '../lib/profile';
  import type { Importance } from '../lib/types';

  const p = app.profile;
  const stepIds = ['today', 'expected', 'budget', 'charging', 'family', 'parking', 'priorities', 'result'] as const;
  type Step = (typeof stepIds)[number];
  let step = $state<Step>('today');
  const visible = $derived(stepIds.filter((s) => !(s === 'today' && p.first_time_buyer)));
  const pos = $derived(visible.indexOf(step));
  let mode = $state<'direct' | 'week'>('direct');
  let reuse = $state(true);
  let withCar = $state(p.current_car !== null);

  $effect(() => {
    JSON.stringify(app.profile); // afhænger af al profilindhold
    app.save();
  });

  const mixOk = $derived(validMix(p.charging_mix));
  const mixSum = $derived(p.charging_mix.home + p.charging_mix.work + p.charging_mix.public_ac + p.charging_mix.dc);

  function next() {
    if (step === 'expected') {
      if (mode === 'week' && p.expected_usage.km_per_week != null) {
        p.expected_usage.km_per_year = annualKm({ km_per_week: p.expected_usage.km_per_week, extra_trips_per_year: p.expected_usage.extra_trips_per_year ?? 0, extra_trip_km: p.expected_usage.extra_trip_km ?? 0 });
      }
    }
    step = visible[Math.min(pos + 1, visible.length - 1)];
  }
  function back() {
    step = visible[Math.max(pos - 1, 0)];
  }
  function toggleCar(on: boolean) {
    withCar = on;
    p.current_car = on ? { fuel: 'diesel', sale_value_today: 100000, residual_at_horizon: 60000, consumption: 5.5, tax_per_year: 3000, insurance_per_year: 6000, service_per_year: 4000, tires_per_year: 2000, remaining_financing_cost: 0 } : null;
  }
  function reuseUsage() {
    if (reuse && p.current_usage?.km_per_year) p.expected_usage.km_per_year = p.current_usage.km_per_year;
  }
  function pct(n: number) {
    return Math.round(n * 100);
  }
  const imp = (key: string, def: Importance) => (p.answers[`imp_${key}`] as Importance | undefined) ?? def;

  const rec = $derived(step === 'result' ? recommend(idx, $state.snapshot(app.profile) as typeof p, today) : null);
  function relax(key: string) {
    p.relaxed = [...p.relaxed, key];
  }
  function restart() {
    app.resetProfile();
    location.reload();
  }
</script>

{#snippet candidate(c: Candidate, primary: boolean)}
  <article class="card" style={primary ? 'border-color:var(--brand);border-width:2px' : ''}>
    <p class="badge">{c.role ?? 'Alternativ'}</p>
    <h3 style="margin-top:.3rem"><a href="/variant/{c.variant_id}">{c.name}</a> · {dkk(c.price)}</h3>
    {#if c.cost}<p><strong>{dkk(c.cost.monthly)}</strong> pr. måned · {dkk(c.cost.total)} over {p.horizon_months} mdr.</p>{/if}
    <h4>Vigtigste grunde</h4>
    <ul>{#each c.reasons as r}<li>{r}</li>{/each}</ul>
    {#if c.compromises.length}<h4>Kompromiser</h4><ul>{#each c.compromises as r}<li>{r}</li>{/each}</ul>{/if}
    <h4>Antagelser</h4>
    <ul class="small">
      <li>Forbrug vægtet efter {pct(p.highway_share)} % motorvej og {pct(p.winter_share)} % vinter. {c.cost_notes.join(' ')}</li>
      <li>Restværdi {p.assumptions.residual_pct_ev} % af anskaffelsen; energipriser og øvrige poster er dine redigerbare skøn.</li>
      {#if c.total_prefs}<li>{c.assessed} af {c.total_prefs} valgte præferencer kunne vurderes med dokumenteret data.</li>{/if}
    </ul>
    <h4>Tjek på prøveturen</h4>
    <ul class="small">{#each c.checks as r}<li>{r}</li>{/each}</ul>
    <details><summary>Beregningsgrundlag</summary>
      {#if c.cost}
        <div class="scroll"><table class="small"><tbody>
          <tr><th scope="row">Værditab</th><td>{dkk(c.cost.depreciation)}</td></tr>
          <tr><th scope="row">Finansiering (netto)</th><td>{dkk(c.cost.financing)}</td></tr>
          <tr><th scope="row">Energi ({Math.round(c.cost.energy_kwh_total).toLocaleString('da-DK')} kWh)</th><td>{dkk(c.cost.energy)}</td></tr>
          <tr><th scope="row">Afgift</th><td>{dkk(c.cost.tax)}</td></tr>
          <tr><th scope="row">Forsikring</th><td>{dkk(c.cost.insurance)}</td></tr>
          <tr><th scope="row">Service og dæk</th><td>{dkk(c.cost.service_tires)}</td></tr>
          <tr><th scope="row">Installation (særskilt)</th><td>{dkk(c.cost.installation)}</td></tr>
          <tr><th scope="row">Abonnement (særskilt)</th><td>{dkk(c.cost.subscription)}</td></tr>
          <tr><th scope="row">I alt</th><td><strong>{dkk(c.cost.total)}</strong></td></tr>
        </tbody></table></div>
      {/if}
      <p class="small"><a href="/variant/{c.variant_id}">Se kilder og metode for hver værdi</a></p>
    </details>
    <button class="btn small" onclick={() => app.toggleCompare(c.variant_id)} aria-pressed={app.compare.includes(c.variant_id)}>{app.compare.includes(c.variant_id) ? '✓ I sammenligning' : '+ Sammenlign'}</button>
  </article>
{/snippet}

<h1>Find min bil</h1>
{#if app.storage !== 'ok'}<p class="banner" role="alert">Lokal lagring er {app.storage === 'full' ? 'fuld' : 'blokeret'} – din profil gemmes ikke.</p>{/if}
<p class="muted" id="status">Trin {pos + 1} af {visible.length}</p>
<div class="progress" role="progressbar" aria-valuemin="1" aria-valuemax={visible.length} aria-valuenow={pos + 1} aria-label="Fremdrift"><div style="width:{((pos + 1) / visible.length) * 100}%"></div></div>

{#if step === 'today'}
  <h2>Din kørsel i dag</h2>
  <label><input type="checkbox" bind:checked={p.first_time_buyer} /> Jeg har ingen bil i dag (førstegangskøber)</label>
  {#if !p.first_time_buyer}
    <label class="field">Km pr. år
      <input type="number" min="0" inputmode="numeric" value={p.current_usage?.km_per_year ?? ''} oninput={(e) => { p.current_usage = { km_per_year: e.currentTarget.value === '' ? null : Number(e.currentTarget.value), km_per_week: null, extra_trips_per_year: null, extra_trip_km: null, longest_trip_km: p.current_usage?.longest_trip_km ?? null }; }} />
      <span class="hint">Tom = «Ved ikke». Du kan beregne det i næste trin.</span>
    </label>
    <label class="field">Længste almindelige tur (km)
      <input type="number" min="0" inputmode="numeric" value={p.current_usage?.longest_trip_km ?? ''} oninput={(e) => { p.current_usage = { km_per_year: p.current_usage?.km_per_year ?? null, km_per_week: null, extra_trips_per_year: null, extra_trip_km: null, longest_trip_km: e.currentTarget.value === '' ? null : Number(e.currentTarget.value) }; }} />
    </label>
    <label><input type="checkbox" checked={withCar} onchange={(e) => toggleCar(e.currentTarget.checked)} /> Brug min nuværende bil som økonomisk reference</label>
    {#if p.current_car}
      <fieldset>
        <legend>Nuværende bil (ingen nummerplade nødvendig)</legend>
        <label class="field">Drivmiddel
          <select bind:value={p.current_car.fuel}><option value="petrol">Benzin</option><option value="diesel">Diesel</option><option value="hybrid">Hybrid</option><option value="ev">Elbil</option></select>
        </label>
        <label class="field">Salgsværdi i dag (kr.)<span class="hint">Historisk købspris og afdrag indgår ikke.</span><input type="number" min="0" bind:value={p.current_car.sale_value_today} /></label>
        <label class="field">Forventet restværdi ved skiftet horisont (kr.)<input type="number" min="0" bind:value={p.current_car.residual_at_horizon} /></label>
        <label class="field">Forbrug ({p.current_car.fuel === 'ev' ? 'kWh' : 'l'}/100 km)<input type="number" step="0.1" min="0" bind:value={p.current_car.consumption} /></label>
        <label class="field">Afgift pr. år (kr.)<input type="number" min="0" bind:value={p.current_car.tax_per_year} /></label>
        <label class="field">Forsikring pr. år (kr.)<input type="number" min="0" bind:value={p.current_car.insurance_per_year} /></label>
        <label class="field">Service og reparation pr. år (kr.)<input type="number" min="0" bind:value={p.current_car.service_per_year} /></label>
        <label class="field">Dæk pr. år (kr.)<input type="number" min="0" bind:value={p.current_car.tires_per_year} /></label>
        <label class="field">Resterende renter og gebyrer (kr.)<input type="number" min="0" bind:value={p.current_car.remaining_financing_cost} /></label>
      </fieldset>
    {/if}
  {/if}
{:else if step === 'expected'}
  <h2>Forventet kørsel fremover</h2>
  {#if !p.first_time_buyer && p.current_usage?.km_per_year}
    <label><input type="checkbox" bind:checked={reuse} onchange={reuseUsage} /> Genbrug mit nuværende kilometertal ({p.current_usage.km_per_year.toLocaleString('da-DK')} km/år)</label>
  {/if}
  {#if !reuse || p.first_time_buyer || !p.current_usage?.km_per_year}
    <fieldset><legend>Sådan angiver du kørslen</legend>
      <label><input type="radio" bind:group={mode} value="direct" /> Indtast km pr. år</label>
      <label><input type="radio" bind:group={mode} value="week" /> Beregn ud fra typisk uge + ekstra ture</label>
    </fieldset>
    {#if mode === 'direct'}
      <label class="field">Km pr. år<input type="number" min="0" bind:value={p.expected_usage.km_per_year} /></label>
    {:else}
      <label class="field">Typisk uge (km)<input type="number" min="0" bind:value={p.expected_usage.km_per_week} /></label>
      <label class="field">Ekstra lange ture pr. år<span class="hint">Tælles oven i ugerne (48 uger regnet), så de ikke tælles to gange.</span><input type="number" min="0" bind:value={p.expected_usage.extra_trips_per_year} /></label>
      <label class="field">Km pr. ekstra tur (tur-retur)<input type="number" min="0" bind:value={p.expected_usage.extra_trip_km} /></label>
      <p>Beregnet: <strong>{annualKm({ km_per_week: p.expected_usage.km_per_week ?? 0, extra_trips_per_year: p.expected_usage.extra_trips_per_year ?? 0, extra_trip_km: p.expected_usage.extra_trip_km ?? 0 }).toLocaleString('da-DK')} km/år</strong></p>
    {/if}
  {/if}
  <label class="field">Længste almindelige tur (km)<input type="number" min="0" bind:value={p.expected_usage.longest_trip_km} /></label>
  <label class="field">Andel motorvej: {pct(p.highway_share)} %<input type="range" min="0" max="1" step="0.05" bind:value={p.highway_share} /></label>
  <label class="field">Andel vinterkørsel: {pct(p.winter_share)} %<input type="range" min="0" max="1" step="0.05" bind:value={p.winter_share} /></label>
  <label class="field">Ejertid (måneder)
    <select bind:value={p.horizon_months}>{#each [24, 36, 48, 60, 72] as m}<option value={m}>{m}</option>{/each}</select>
  </label>
{:else if step === 'budget'}
  <h2>Budget</h2>
  <label class="field">Højeste kontantpris (kr.)<span class="hint">Tom = ingen grænse / «Ved ikke».</span>
    <input type="number" min="0" step="5000" inputmode="numeric" value={p.budget.max_price_dkk ?? ''} oninput={(e) => (p.budget.max_price_dkk = e.currentTarget.value === '' ? null : Number(e.currentTarget.value))} />
  </label>
  <label class="field">Nettofinansieringsomkostning over ejertiden (kr.)<span class="hint">Renter og gebyrer. 0 ved kontantkøb. Finansieringskampagner medtages kun, hvis du angiver et beløb over 0.</span>
    <input type="number" min="0" bind:value={p.assumptions.financing_net_cost} />
  </label>
{:else if step === 'charging'}
  <h2>Opladning</h2>
  <p class="muted">Fordel din energi mellem ladeformer. Summen skal være 100 %.</p>
  <div class="row">
    <label class="field">Hjemme (%)<input type="number" min="0" max="100" bind:value={p.charging_mix.home} /></label>
    <label class="field">Arbejde (%)<input type="number" min="0" max="100" bind:value={p.charging_mix.work} /></label>
    <label class="field">Offentlig AC (%)<input type="number" min="0" max="100" bind:value={p.charging_mix.public_ac} /></label>
    <label class="field">Hurtigladning (%)<input type="number" min="0" max="100" bind:value={p.charging_mix.dc} /></label>
  </div>
  <p role={mixOk ? undefined : 'alert'} class:badge={true} class:bad={!mixOk} class:ok={mixOk}>{mixOk ? '✓' : '✗'} Sum: {mixSum} %</p>
  <details open><summary>Priser pr. kWh (skøn – ret til dine egne)</summary>
    <div class="row">
      <label class="field">Hjemme<input type="number" step="0.1" bind:value={p.assumptions.price_kwh.home} /></label>
      <label class="field">Arbejde<input type="number" step="0.1" bind:value={p.assumptions.price_kwh.work} /></label>
      <label class="field">Offentlig AC<input type="number" step="0.1" bind:value={p.assumptions.price_kwh.public_ac} /></label>
      <label class="field">Hurtigladning<input type="number" step="0.1" bind:value={p.assumptions.price_kwh.dc} /></label>
    </div>
  </details>
  <label class="field">Installation af ladeboks (kr., vises særskilt)<input type="number" min="0" bind:value={p.assumptions.installation_dkk} /></label>
  <label class="field">Ladeabonnement (kr./md., vises særskilt)<input type="number" min="0" bind:value={p.assumptions.subscription_per_month} /></label>
{:else if step === 'family'}
  <h2>Familie, sæder og bagage</h2>
  <p class="muted">Tom = «Ved ikke». Ukendt bekræfter aldrig et krav.</p>
  <label class="field">Antal sæder du skal bruge<input type="number" min="1" max="9" bind:value={p.answers.seats} /></label>
  <label class="field">ISOFIX-pladser (børnesæder)<input type="number" min="0" max="4" bind:value={p.answers.isofix} /></label>
  <label class="field">Bagagerum mindst (liter)<span class="hint">Fx 400 l til klapvogn, 500 l til hundebur.</span><input type="number" min="0" bind:value={p.answers.trunk_l} /></label>
  <label><input type="checkbox" checked={p.answers.imp_rear_space === 'preference'} onchange={(e) => (p.answers.imp_rear_space = e.currentTarget.checked ? 'preference' : 'none')} /> Høje bagsædepassagerer (benplads er en præference)</label>
{:else if step === 'parking'}
  <h2>Parkering og træk</h2>
  <label class="field">Største bredde du kan parkere (mm, uden spejle)<input type="number" min="0" bind:value={p.answers.parking_width_mm} /></label>
  <label class="field">Største længde (mm)<span class="hint">Garage/carport. Tom = «Ved ikke».</span><input type="number" min="0" bind:value={p.answers.max_length_mm} /></label>
  <label class="field">Største højde (mm)<span class="hint">Fx p-hus eller garageport.</span><input type="number" min="0" bind:value={p.answers.max_height_mm} /></label>
  <label class="field">Træk: vægt på anhænger/campingvogn (kg, med bremser)<span class="hint">0 eller tom = intet træk.</span><input type="number" min="0" bind:value={p.answers.tow_kg} /></label>
  <label><input type="checkbox" checked={p.answers.no_stop_trip === true} onchange={(e) => (p.answers.no_stop_trip = e.currentTarget.checked)} /> Min længste tur ({p.expected_usage.longest_trip_km ?? '?'} km) skal kunne køres uden ladestop om vinteren</label>
{:else if step === 'priorities'}
  <h2>Hvad betyder mest?</h2>
  <p class="muted">Vælg for hvert ønske om det er et krav, en præference eller uden betydning.</p>
  {#each WISH_DEFS.filter((d) => ['fast_charge', 'winter_range', 'ncap', 'rear_space', 'efficiency', 'small_turning'].includes(d.key)) as d}
    <label class="field">{d.label_da}
      <select value={imp(d.key, d.defaultImportance)} onchange={(e) => (p.answers[`imp_${d.key}`] = e.currentTarget.value)}>
        <option value="requirement">Krav</option><option value="preference">Præference</option><option value="none">Uden betydning</option>
      </select>
    </label>
  {/each}
  {#if p.charging_mix.home < 50}<p class="small">Du lader mest uden for hjemmet – hurtig hurtigopladning er forvalgt som præference.</p>{/if}
{:else if rec}
  <h2>Dit resultat</h2>
  <p class="small muted">Katalogversion {rec.catalog_version}. Samme input og katalog giver altid samme resultat. Ingen betalte placeringer.</p>
  <div class="card" style="margin-bottom:1rem">
    <strong>Dine krav:</strong>
    {#if rec.hard.length}<ul>{#each rec.hard as h}<li>{h.label_da}</li>{/each}</ul>{:else}<span> ingen</span>{/if}
    <strong>Præferencer:</strong>
    {#if rec.prefs.length}<ul>{#each rec.prefs as h}<li>{h.label_da}</li>{/each}</ul>{:else}<span> ingen</span>{/if}
    {#if p.relaxed.length}<p class="small">Godkendte lempelser: {p.relaxed.join(', ')} <button class="btn small" onclick={() => (p.relaxed = [])}>Fortryd lempelser</button></p>{/if}
    <p class="small">{#if rec.coverage.total}Vurderbare præferencer: {rec.coverage.assessed} af {rec.coverage.total}.{/if} {#if rec.coverage.may_change_ranking}<strong>⚠ Manglende oplysninger kan ændre rangeringen.</strong>{/if}</p>
  </div>
  {#if rec.primary}
    {@render candidate(rec.primary, true)}
    {#if rec.alternatives.length}
      <h2>Reelle alternativer</h2>
      <div class="grid">{#each rec.alternatives as c}{@render candidate(c, false)}{/each}</div>
    {/if}
  {:else}
    <div class="card" role="status">
      <h3 style="margin-top:0">Ingen egnede biler</h3>
      <p>Ingen variant opfylder alle krav med dokumenteret data.</p>
      {#each rec.relaxations as r}
        <p>{r.consequence_da} <button class="btn small" onclick={() => relax(r.key)}>Godkend lempelse</button></p>
      {/each}
      {#if !rec.relaxations.length}<p>Prøv at ændre et krav eller <a href="/explore">udforsk selv</a>.</p>{/if}
    </div>
  {/if}
  {#if rec.undocumented_only.length}
    <details style="margin-top:1rem"><summary>Biler der mangler dokumentation ({rec.undocumented_only.length})</summary>
      <ul>{#each rec.undocumented_only as u}<li><a href="/variant/{u.variant_id}">{u.name}</a>: kan ikke bekræfte {u.undocumented.map((x) => x.label_da).join('; ')}</li>{/each}</ul>
    </details>
  {/if}
  {#if rec.blocked.length}
    <details><summary>Biler der ikke opfylder dine krav ({rec.blocked.length})</summary>
      <ul>{#each rec.blocked as u}<li>{u.name}: ✗ {u.failed.map((x) => x.label_da).join('; ')}</li>{/each}</ul>
    </details>
  {/if}
  <p style="margin-top:1rem"><button class="btn small" onclick={restart}>Start forfra og slet profil</button></p>
{/if}

<div class="row" style="margin-top:1.5rem">
  {#if pos > 0}<button class="btn" onclick={back}>← Tilbage</button>{/if}
  {#if step !== 'result'}
    <button class="btn primary" onclick={next} disabled={step === 'charging' && !mixOk}>{step === 'priorities' ? 'Se resultat' : 'Næste'} →</button>
    {#if ['family', 'parking', 'priorities'].includes(step)}<button class="btn" onclick={next}>Spring over</button>{/if}
  {/if}
</div>
