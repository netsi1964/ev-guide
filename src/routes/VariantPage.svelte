<script lang="ts">
  import { app, catalog, idx, today } from '../lib/state.svelte';
  import { dkk, formatValue, variantName } from '../lib/catalog';
  import { costFor } from '../lib/recommend';
  import Evidence from '../components/Evidence.svelte';

  let { id }: { id: string } = $props();
  const v = $derived(idx.variant(id));
  const offers = $derived(idx.offersByVariant.get(id) ?? []);
  const active = $derived(idx.price(id, today));
  const groups = [...new Set(catalog.facets.map((f) => f.group))];
  const cost = $derived(v ? costFor(idx, id, app.profile, today) : null);
  const sources = $derived(new Map(catalog.sources.map((s) => [s.source_id, s])));
</script>

{#if !v}
  <h1>Variant ikke fundet</h1>
  <p>Linket peger på en variant, der ikke findes i kataloget. <a href="/explore">Udforsk biler</a></p>
{:else}
  <h1>{variantName(v)}</h1>
  <p class="muted">{v.generation} · {v.model_year ?? 'årgang ukendt'} · batteri {v.battery_key} · {v.drivetrain.toUpperCase()}</p>
  {#if v.status === 'discontinued'}
    <p class="banner">Denne variant er udgået. Id'et bevares, så gamle sammenligningslinks virker.</p>
  {/if}
  <div class="row">
    <button class="btn" aria-pressed={app.compare.includes(id)} onclick={() => app.toggleCompare(id)}>{app.compare.includes(id) ? '✓ I sammenligning' : '+ Sammenlign'}</button>
  </div>

  <h2>Pris</h2>
  {#if active}
    <p><strong>{dkk(active.price)}</strong> {active.delivery_known ? 'inkl. levering' : '(leveringsomkostning ukendt)'} · kontrolleret {active.offer.checked_at.slice(0, 10)}</p>
  {:else}<p>Ingen gældende pris.</p>{/if}
  <div class="scroll"><table>
    <thead><tr><th>Tilbud</th><th>Pris</th><th>Gyldighed</th><th>Vilkår</th><th>Status</th></tr></thead>
    <tbody>
      {#each offers as o}
        <tr>
          <th scope="row">{o.kind === 'list' ? 'Listepris' : o.kind === 'campaign' ? 'Kampagne' : 'Kampagne (kræver finansiering)'}</th>
          <td>{dkk(o.price_dkk)}</td>
          <td>{o.valid_from ?? '—'} → {o.valid_until ?? '—'}</td>
          <td>{o.conditions ?? '—'}</td>
          <td>{o.valid_until && o.valid_until < today ? (o.kind === 'list' ? '⌛ Prisliste udløbet – pris ikke bekræftet' : '⌛ Udløbet') : '✓ Gældende'}</td>
        </tr>
      {/each}
    </tbody>
  </table></div>
  <p class="small muted">Bestillingsstatus: {({ orderable: 'kan bestilles (ifølge importøren)', sold_out: 'udsolgt', announced: 'annonceret', discontinued: 'udgået', unknown: 'ikke dokumenteret' } as Record<string, string>)[v.order_status]}</p>

  <h2>Ejerøkonomi ({app.profile.horizon_months} mdr., {(app.profile.expected_usage.km_per_year ?? 0).toLocaleString('da-DK')} km/år)</h2>
  {#if cost?.cost}
    <p><strong>{dkk(cost.cost.monthly)} pr. måned</strong> · {dkk(cost.cost.total)} i alt (skøn ud fra dine standardantagelser). <a href="/find">Tilpas din profil</a></p>
    {#each cost.notes as n}<p class="small muted">⚠ {n}</p>{/each}
  {:else}<p class="muted">{cost?.notes.join(' ')}</p>{/if}

  {#each groups as g}
    {@const fs = catalog.facets.filter((f) => f.group === g)}
    <h2>{g}</h2>
    <div class="scroll">
      <table>
        <thead><tr><th>Egenskab</th><th>Værdi</th><th>Evidens</th><th>Kilde og kontekst</th></tr></thead>
        <tbody>
          {#each fs as f}
            {@const obs = idx.observations(id, f.facet_id)}
            <tr>
              <th scope="row">{f.label_da}
                <details><summary class="small muted">Forklaring</summary><p class="small">{f.definition_da} {f.practical_da}</p></details>
              </th>
              {#if obs.length}
                <td>{#each obs as o}<div>{formatValue(o.value, o.unit)}</div>{/each}</td>
                <td>{#each obs as o}<div><Evidence obs={o} /></div>{/each}</td>
                <td class="small">{#each obs as o}
                  <div>
                    {#if o.value === null}Ukendt: {o.missing_reason ?? 'ukendt grund'}.{/if}
                    <a href={sources.get(o.source_id)?.url} rel="noopener noreferrer">{sources.get(o.source_id)?.publisher ?? o.source_id}</a>,
                    kontrolleret {o.checked_at.slice(0, 10)}, {o.applicability === 'exact' ? 'gælder varianten' : o.applicability === 'equivalent' ? 'teknisk ækvivalent variant' : o.applicability === 'model_level' ? 'kun modelniveau' : 'variantmatch uafklaret'}
                    {#if Object.keys(o.context).length}· {Object.entries(o.context).map(([k, x]) => `${k}: ${x}`).join(', ')}{/if}
                  </div>{/each}</td>
              {:else}
                <td>Ukendt</td><td>—</td><td class="small">Ingen observation i kataloget.</td>
              {/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  {/each}
{/if}
