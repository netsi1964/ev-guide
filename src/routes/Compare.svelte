<script lang="ts">
  import { router } from '../lib/router.svelte';
  import { app, catalog, idx, today } from '../lib/state.svelte';
  import { dkk, formatValue, variantName } from '../lib/catalog';
  import { costFor, currentCarCosts, recommend } from '../lib/recommend';
  import { ownershipCost } from '../lib/economics';
  import { applyScenario, expectedKm } from '../lib/profile';
  import Evidence from '../components/Evidence.svelte';

  const urlIds = $derived((router.params.get('ids') ?? '').split(',').filter((x) => x && idx.variant(x)).slice(0, 3));
  const ids = $derived(urlIds.length ? urlIds : app.compare);
  let onlyDiff = $state(false);

  function setIds(next: string[]) {
    app.setCompare(next);
    router.replaceQuery(new URLSearchParams(next.length ? { ids: next.join(',') } : {}));
  }
  const scenario = $derived(app.profile.assumptions.scenario);
  function setScenario(s: 'low' | 'mid' | 'high') {
    app.profile.assumptions.scenario = s;
    app.save();
  }

  const costs = $derived(ids.map((id) => costFor(idx, id, app.profile, today)));
  const current = $derived.by(() => {
    const c = currentCarCosts(app.profile);
    if (!c) return null;
    return ownershipCost(c, { km_per_year: expectedKm(app.profile), horizon_months: app.profile.horizon_months }, app.profile.charging_mix, applyScenario(app.profile.assumptions));
  });
  const rec = $derived(recommend(idx, app.profile, today));
  const statusOf = (id: string) => {
    const e = rec.eligible.find((c) => c.variant_id === id);
    if (e) return { t: 'ok', label: '✓ Opfylder dine krav', c: e };
    const b = rec.blocked.find((x) => x.variant_id === id);
    if (b) return { t: 'bad', label: `✗ Opfylder ikke: ${b.failed.map((f) => f.label_da).join('; ')}`, c: null };
    const u = rec.undocumented_only.find((x) => x.variant_id === id);
    if (u) return { t: 'unknown', label: `? Mangler dokumentation: ${u.undocumented.map((f) => f.label_da).join('; ')}`, c: null };
    return { t: 'unknown', label: '? Ikke vurderet (udgået eller uden pris)', c: null };
  };
  const rows = $derived(
    catalog.facets.map((f) => {
      const cells = ids.map((id) => idx.resolve(id, f.facet_id, false));
      const vals = cells.map((c) => (c ? String(c.value) : 'Ukendt'));
      const differs = new Set(vals).size > 1;
      const methods = new Set(cells.filter(Boolean).map((c) => `${c!.obs.evidence_kind}|${JSON.stringify(c!.obs.context)}`));
      return { f, cells, differs, methodDiff: methods.size > 1 };
    })
  );
  const groups = [...new Set(catalog.facets.map((f) => f.group))];
  const cheapest = $derived.by(() => {
    const m = costs.map((c, i) => ({ i, m: c.cost?.monthly ?? Infinity })).sort((a, b) => a.m - b.m)[0];
    return m && m.m !== Infinity ? m.i : -1;
  });
  const remaining = $derived(catalog.variants.filter((v) => v.status === 'active' && !ids.includes(v.variant_id)));
</script>

<h1>Sammenlign</h1>
{#if !ids.length}
  <p>Du har ikke valgt nogen varianter endnu. Tilføj op til tre fra <a href="/explore">Udforsk biler</a>, <a href="/inspiration">Inspiration</a> eller <a href="/find">Find min bil</a>.</p>
{:else}
  <div class="row">
    <label><input type="checkbox" bind:checked={onlyDiff} /> Vis kun forskelle</label>
    <label>Scenarie
      <select value={scenario} onchange={(e) => setScenario(e.currentTarget.value as 'low' | 'mid' | 'high')}>
        <option value="low">Lavt omkostningsskøn</option><option value="mid">Middel</option><option value="high">Højt omkostningsskøn</option>
      </select>
    </label>
    {#if ids.length < 3}
      <label>Tilføj variant
        <select onchange={(e) => { if (e.currentTarget.value) setIds([...ids, e.currentTarget.value]); e.currentTarget.value = ''; }}>
          <option value="">Vælg…</option>
          {#each remaining as v}<option value={v.variant_id}>{variantName(v)}</option>{/each}
        </select>
      </label>
    {/if}
  </div>

  <h2>Konklusion ud fra dine kriterier</h2>
  <div class="card">
    <ul>
      {#each ids as id, i}
        {@const s = statusOf(id)}
        <li><strong>{variantName(idx.variant(id)!)}</strong>: {s.label}
          {#if costs[i].cost}· {dkk(costs[i].cost!.monthly)}/md.
            {#if i === cheapest && ids.length > 1}<span class="badge ok">Laveste månedlige omkostning</span>{:else if cheapest >= 0 && ids.length > 1}· {dkk(costs[i].cost!.monthly - costs[cheapest].cost!.monthly)}/md. mere end billigste{/if}
          {/if}
          {#if current && costs[i].cost}· {costs[i].cost!.monthly - current.monthly >= 0 ? '+' : '−'}{dkk(Math.abs(costs[i].cost!.monthly - current.monthly))}/md. ift. din nuværende bil{/if}
        </li>
      {/each}
    </ul>
    <p class="small muted">Konklusionen bruger din profil ({app.profile.horizon_months} mdr., {expectedKm(app.profile).toLocaleString('da-DK')} km/år). <a href="/find">Ret profil</a> · Ejerøkonomi er et skøn med redigerbare antagelser. En billigere bil passer bedre, hvis dens plads, vinterrækkevidde og opladning stadig dækker dit behov.</p>
  </div>

  <div class="scroll" style="margin-top:1rem">
    <table>
      <caption class="sr">Sammenligning af valgte varianter</caption>
      <thead>
        <tr><th scope="col">Kriterium</th>
          {#each ids as id}
            <th scope="col"><a href="/variant/{id}">{variantName(idx.variant(id)!)}</a>
              <button class="btn small" style="min-height:28px" onclick={() => setIds(ids.filter((x) => x !== id))} aria-label="Fjern {variantName(idx.variant(id)!)}">Fjern</button></th>
          {/each}
        </tr>
      </thead>
      <tbody>
        <tr><th scope="row">Pris</th>{#each ids as id}{@const p = idx.price(id, today)}<td>{p ? dkk(p.price) : 'Ukendt'}</td>{/each}</tr>
        <tr><th scope="row">Månedlig omkostning</th>{#each costs as c}<td>{c.cost ? dkk(c.cost.monthly) : 'Ukendt'}</td>{/each}</tr>
        <tr><th scope="row">Samlet ({app.profile.horizon_months} mdr.)</th>{#each costs as c}<td>{c.cost ? dkk(c.cost.total) : 'Ukendt'}</td>{/each}</tr>
        {#each groups as g}
          <tr><th scope="colgroup" colspan={ids.length + 1} style="background:var(--accent)">{g}</th></tr>
          {#each rows.filter((r) => r.f.group === g && (!onlyDiff || r.differs)) as r}
            <tr class:diff={r.differs}>
              <th scope="row">{r.f.label_da} {#if r.f.unit}<span class="muted small">({r.f.unit})</span>{/if}</th>
              {#each r.cells as c}
                <td>
                  {#if c}{formatValue(c.value, null)} <Evidence obs={c.obs} />
                    {#if r.methodDiff}<div class="small muted">Metode: {Object.entries(c.obs.context).map(([k, v]) => `${k}=${v}`).join(', ') || 'ikke angivet'}</div>{/if}
                  {:else}
                    <details><summary>Ukendt</summary><span class="small">Ingen dokumenteret observation for denne variant.</span></details>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        {/each}
      </tbody>
    </table>
  </div>
  <p class="small muted">Gule rækker viser forskelle. {#if rows.some((r) => r.methodDiff)}Hvor testmetode eller målegrænse afviger, vises metoden i cellen.{/if}</p>
{/if}
