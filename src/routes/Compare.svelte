<script lang="ts">
  import { router } from '../lib/router.svelte';
  import { app, catalog, idx, today } from '../lib/state.svelte';
  import { dkk, formatValue, variantName } from '../lib/catalog';
  import { costFor, currentCarCosts, recommend } from '../lib/recommend';
  import { ownershipCost } from '../lib/economics';
  import { applyScenario, expectedKm } from '../lib/profile';
  import X from '@lucide/svelte/icons/x';
  import * as Card from '$lib/components/ui/card';
  import * as Table from '$lib/components/ui/table';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { Checkbox } from '$lib/components/ui/checkbox';
  import { Label } from '$lib/components/ui/label';
  import { NativeSelect, NativeSelectOption } from '$lib/components/ui/native-select';
  import Evidence from '../components/Evidence.svelte';
  import Explain from '../components/Explain.svelte';
  import AskChatGpt from '../components/AskChatGpt.svelte';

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
  <div class="flex flex-wrap items-end gap-4">
    <div class="flex min-h-11 items-center gap-2">
      <Checkbox id="only-diff" bind:checked={onlyDiff} />
      <Label for="only-diff">Vis kun forskelle</Label>
    </div>
    <div class="grid gap-1.5">
      <Label for="scenario">Scenarie</Label>
      <NativeSelect id="scenario" value={scenario} onchange={(e) => setScenario(e.currentTarget.value as 'low' | 'mid' | 'high')}>
        <NativeSelectOption value="low">Lavt omkostningsskøn</NativeSelectOption>
        <NativeSelectOption value="mid">Middel</NativeSelectOption>
        <NativeSelectOption value="high">Højt omkostningsskøn</NativeSelectOption>
      </NativeSelect>
    </div>
    {#if ids.length < 3}
      <div class="grid gap-1.5">
        <Label for="add-variant">Tilføj variant</Label>
        <NativeSelect id="add-variant" onchange={(e) => { if (e.currentTarget.value) setIds([...ids, e.currentTarget.value]); e.currentTarget.value = ''; }}>
          <NativeSelectOption value="">Vælg…</NativeSelectOption>
          {#each remaining as v}<NativeSelectOption value={v.variant_id}>{variantName(v)}</NativeSelectOption>{/each}
        </NativeSelect>
      </div>
    {/if}
  </div>

  <h2>Konklusion ud fra dine kriterier</h2>
  <Card.Root class="text-base">
    <Card.Content>
      <ul class="space-y-1">
        {#each ids as id, i}
          {@const s = statusOf(id)}
          <li><strong>{variantName(idx.variant(id)!)}</strong>:
            <span class={s.t === 'ok' ? 'text-success' : s.t === 'bad' ? 'text-destructive' : 'text-muted-foreground'}>{s.label}</span>
            {#if costs[i].cost}· {dkk(costs[i].cost!.monthly)}/md.
              {#if i === cheapest && ids.length > 1}<Badge variant="secondary" class="text-success">Laveste månedlige omkostning</Badge>{:else if cheapest >= 0 && ids.length > 1}· {dkk(costs[i].cost!.monthly - costs[cheapest].cost!.monthly)}/md. mere end billigste{/if}
            {/if}
            {#if current && costs[i].cost}· {costs[i].cost!.monthly - current.monthly >= 0 ? '+' : '−'}{dkk(Math.abs(costs[i].cost!.monthly - current.monthly))}/md. ift. din nuværende bil{/if}
          </li>
        {/each}
      </ul>
      <p class="text-sm text-muted-foreground">Konklusionen bruger din profil ({app.profile.horizon_months} mdr., {expectedKm(app.profile).toLocaleString('da-DK')} km/år). <a href="/find">Ret profil</a> · Ejerøkonomi er et skøn med redigerbare antagelser. En billigere bil passer bedre, hvis dens plads, vinterrækkevidde og opladning stadig dækker dit behov.</p>
    </Card.Content>
  </Card.Root>

  <AskChatGpt {ids} />

  <h2>Alle kriterier</h2>
  <Card.Root class="py-0">
    <Table.Root>
      <Table.Caption class="sr-only">Sammenligning af valgte varianter</Table.Caption>
      <Table.Header class="bg-muted/60">
        <Table.Row>
          <Table.Head scope="col" class="sticky left-0 bg-muted">Kriterium</Table.Head>
          {#each ids as id}
            {@const name = variantName(idx.variant(id)!)}
            <Table.Head scope="col" class="h-auto min-w-48 py-2 whitespace-normal">
              <div class="flex items-start justify-between gap-2">
                <a href="/variant/{id}">{name}</a>
                <Button variant="ghost" size="icon-sm" onclick={() => setIds(ids.filter((x) => x !== id))} aria-label="Fjern {name}"><X /></Button>
              </div>
            </Table.Head>
          {/each}
        </Table.Row>
      </Table.Header>
      <Table.Body>
        <Table.Row><Table.Head scope="row" class="sticky left-0 bg-card">Pris</Table.Head>{#each ids as id}{@const p = idx.price(id, today)}<Table.Cell>{p ? dkk(p.price) : 'Ukendt'}</Table.Cell>{/each}</Table.Row>
        <Table.Row><Table.Head scope="row" class="sticky left-0 bg-card">Månedlig omkostning</Table.Head>{#each costs as c}<Table.Cell>{c.cost ? dkk(c.cost.monthly) : 'Ukendt'}</Table.Cell>{/each}</Table.Row>
        <Table.Row><Table.Head scope="row" class="sticky left-0 bg-card">Samlet ({app.profile.horizon_months} mdr.)</Table.Head>{#each costs as c}<Table.Cell>{c.cost ? dkk(c.cost.total) : 'Ukendt'}</Table.Cell>{/each}</Table.Row>
        {#each groups as g}
          <Table.Row class="bg-secondary hover:bg-secondary"><Table.Head scope="colgroup" colspan={ids.length + 1} class="text-secondary-foreground">{g}</Table.Head></Table.Row>
          {#each rows.filter((r) => r.f.group === g && (!onlyDiff || r.differs)) as r}
            <Table.Row class={r.differs ? 'bg-diff hover:bg-diff' : ''}>
              <Table.Head scope="row" class="sticky left-0 h-auto min-w-40 py-2 align-top whitespace-normal {r.differs ? 'bg-diff' : 'bg-card'}">{r.f.label_da} {#if r.f.unit}<span class="text-sm font-normal text-muted-foreground">({r.f.unit})</span>{/if}</Table.Head>
              {#each r.cells as c}
                <Table.Cell class="align-top whitespace-normal">
                  {#if c}{formatValue(c.value, null)} <Evidence obs={c.obs} />
                    {#if r.methodDiff}<div class="text-sm text-muted-foreground">Metode: {Object.entries(c.obs.context).map(([k, v]) => `${k}=${v}`).join(', ') || 'ikke angivet'}</div>{/if}
                  {:else}
                    <Explain label="Ukendt" small><span class="text-sm">Ingen dokumenteret observation for denne variant.</span></Explain>
                  {/if}
                </Table.Cell>
              {/each}
            </Table.Row>
          {/each}
        {/each}
      </Table.Body>
    </Table.Root>
  </Card.Root>
  <p class="text-sm text-muted-foreground">Gule rækker viser forskelle. {#if rows.some((r) => r.methodDiff)}Hvor testmetode eller målegrænse afviger, vises metoden i cellen.{/if}</p>
{/if}
