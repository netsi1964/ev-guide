<script lang="ts">
  import PriceSource from '../components/PriceSource.svelte';
  import { router } from '../lib/router.svelte';
  import { app, catalog, idx, today } from '../lib/state.svelte';
  import { dkk, formatObs, variantName } from '../lib/catalog';
  import { costFor, currentCarCosts, recommend } from '../lib/recommend';
  import { ownershipCost } from '../lib/economics';
  import { applyScenario, expectedKm } from '../lib/profile';
  import X from '@lucide/svelte/icons/x';
  import { cn } from '$lib/utils';
  import Unknown from '../components/Unknown.svelte';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { Checkbox } from '$lib/components/ui/checkbox';
  import { Label } from '$lib/components/ui/label';
  import { Select } from '$lib/components/ui/select';
  import { Combobox } from '$lib/components/ui/combobox';
  import Evidence from '../components/Evidence.svelte';
  import AskChatGpt from '../components/AskChatGpt.svelte';

  const urlIds = $derived((router.params.get('ids') ?? '').split(',').filter((x) => x && idx.variant(x)).slice(0, 3));
  const ids = $derived(urlIds.length ? urlIds : app.compare);
  let onlyDiff = $state(false);
  const SCENARIOS: { value: 'low' | 'mid' | 'high'; label: string }[] = [
    { value: 'low', label: 'Lavt omkostningsskøn' },
    { value: 'mid', label: 'Middel' },
    { value: 'high', label: 'Højt omkostningsskøn' },
  ];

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
      const vals = cells.map((c) => (c ? formatObs(c.obs, null) : 'Ukendt'));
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

<h1>Sammenlign varianter</h1>
{#if !ids.length}
  <div class="rounded-lg border bg-card p-6 max-sm:p-4">
    <p class="mt-0">Du har ikke valgt nogen varianter endnu. Tilføj op til tre fra <a href="/explore">Udforsk biler</a>, <a href="/inspiration">Inspiration</a> eller <a href="/find">Find min bil</a> – eller søg her:</p>
    <div class="grid max-w-lg gap-1.5">
      <Label for="add-variant" class="font-semibold">Tilføj variant</Label>
      <Combobox id="add-variant" placeholder="Søg blandt {remaining.length} varianter…" items={remaining.map((v) => ({ value: v.variant_id, label: variantName(v) }))} onPick={(id) => setIds([...ids, id])} />
    </div>
  </div>
{:else}
  <div class="flex flex-wrap items-end gap-x-6 gap-y-4 rounded-lg border bg-card p-4">
    <div class="flex min-h-11 items-center gap-3">
      <Checkbox id="only-diff" bind:checked={onlyDiff} />
      <Label for="only-diff" class="font-semibold">Vis kun forskelle</Label>
    </div>
    <div class="grid gap-1.5">
      <Label for="scenario" class="font-semibold">Scenarie</Label>
      <Select id="scenario" value={scenario} onValueChange={setScenario} class="min-w-56" items={SCENARIOS} />
    </div>
    {#if ids.length < 3}
      <div class="grid min-w-64 flex-1 gap-1.5">
        <Label for="add-variant" class="font-semibold">Tilføj variant</Label>
        <Combobox id="add-variant" placeholder="Søg blandt {remaining.length} varianter…" items={remaining.map((v) => ({ value: v.variant_id, label: variantName(v) }))} onPick={(id) => setIds([...ids, id])} />
      </div>
    {/if}
  </div>

  <div class="mt-10 mb-4 flex flex-wrap items-baseline justify-between gap-2">
    <h2 class="m-0">Konklusion ud fra dine kriterier</h2>
    <a href="/find" class="text-sm font-semibold">Ret profil</a>
  </div>
  <div class="grid gap-4 md:grid-cols-[repeat(auto-fit,minmax(min(100%,280px),1fr))] lg:gap-6">
    {#each ids as id, i (id)}
      {@const s = statusOf(id)}
      <article class="rounded-lg border bg-card p-6 max-sm:p-4">
        <h3 class="m-0 text-xl leading-7 font-semibold"><a href="/variant/{id}" class="text-foreground no-underline hover:underline">{variantName(idx.variant(id)!)}</a></h3>
        <p class="my-3"><Badge variant={s.t === 'ok' ? 'success' : s.t === 'bad' ? 'destructive' : 'warning'} class="h-auto min-h-6 py-0.5 whitespace-normal">{s.label}</Badge></p>
        {#if costs[i].cost}
          <p class="my-1 text-lg">Ca. <strong class="tabular-nums">{dkk(costs[i].cost!.monthly)}/md.</strong>
            {#if i === cheapest && ids.length > 1}<span class="text-sm font-semibold text-success">· Laveste månedlige omkostning</span>{:else if cheapest >= 0 && ids.length > 1}<span class="text-base">· +{dkk(costs[i].cost!.monthly - costs[cheapest].cost!.monthly)}/md. mere end billigste</span>{/if}
          </p>
          {#if current}<p class="m-0 text-sm text-muted-foreground">{costs[i].cost!.monthly - current.monthly >= 0 ? '+' : '−'}{dkk(Math.abs(costs[i].cost!.monthly - current.monthly))}/md. ift. din nuværende bil</p>{/if}
        {:else}<p class="text-muted-foreground">Månedlig omkostning: Ukendt</p>{/if}
      </article>
    {/each}
  </div>
  <p class="text-sm text-muted-foreground">Konklusionen bruger din profil ({app.profile.horizon_months} mdr., {expectedKm(app.profile).toLocaleString('da-DK')} km/år). Ejerøkonomi er et skøn med redigerbare antagelser. En billigere bil passer bedre, hvis dens plads, vinterrækkevidde og opladning stadig dækker dit behov.</p>

  <AskChatGpt {ids} />

  <div class="mt-10 mb-4 flex flex-wrap items-center justify-between gap-2">
    <h2 class="m-0">Alle kriterier</h2>
    <span class="rounded-full bg-diff px-3 py-1 text-xs font-semibold text-diff-foreground">Markerede rækker viser forskelle</span>
  </div>
  <div class="overflow-x-auto rounded-lg border bg-card">
    <table class="w-full border-collapse text-sm">
      <caption class="sr-only">Sammenligning af valgte varianter</caption>
      <thead class="bg-surface-low">
        <tr>
          <th scope="col" class="sticky left-0 z-10 min-w-36 bg-surface-low px-4 py-3 text-left font-semibold">Egenskab</th>
          {#each ids as id (id)}
            {@const name = variantName(idx.variant(id)!)}
            <th scope="col" class="min-w-52 px-4 py-3 text-left align-top">
              <div class="flex items-start justify-between gap-2">
                <a href="/variant/{id}" class="font-semibold text-foreground no-underline hover:underline">{name}</a>
                <Button variant="ghost" size="icon-sm" onclick={() => setIds(ids.filter((x) => x !== id))} aria-label="Fjern {name}"><X /></Button>
              </div>
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each [['Pris', (id: string) => { const p = idx.price(id, today); return p ? dkk(p.price) : null; }], ['Månedlig omkostning (skøn)', (_: string, i: number) => (costs[i].cost ? 'ca. ' + dkk(costs[i].cost!.monthly) : null)], [`Samlet (${app.profile.horizon_months} mdr., skøn)`, (_: string, i: number) => (costs[i].cost ? 'ca. ' + dkk(costs[i].cost!.total) : null)]] as [label, get]}
          {@const vals = ids.map((id, i) => (get as (id: string, i: number) => string | null)(id, i))}
          {@const differs = new Set(vals).size > 1}
          <tr class={cn('border-t', differs && 'bg-diff text-diff-foreground')}>
            <th scope="row" class={cn('sticky left-0 z-10 px-4 py-3 text-left font-semibold', differs ? 'bg-diff' : 'bg-card')}>{label}</th>
            {#each vals as val, i}
              {@const p = label === 'Pris' ? idx.price(ids[i], today) : null}
              <td class="px-4 py-3 tabular-nums">{#if val}<div class="flex flex-wrap items-center gap-2">{val}{#if p && !p.official}<PriceSource publisher={p.publisher} />{/if}</div>{:else}<Unknown />{/if}</td>
            {/each}
          </tr>
        {/each}
        {#each groups as g}
          <tr class="border-t bg-surface-high"><th scope="colgroup" colspan={ids.length + 1} class="px-4 py-2 text-left text-xs font-semibold tracking-[0.2px] text-secondary-foreground uppercase">{g}</th></tr>
          {#each rows.filter((r) => r.f.group === g && (!onlyDiff || r.differs)) as r}
            <tr class={cn('border-t align-top', r.differs && 'bg-diff text-diff-foreground')}>
              <th scope="row" class={cn('sticky left-0 z-10 min-w-36 px-4 py-3 text-left font-semibold', r.differs ? 'bg-diff' : 'bg-card')}>{r.f.label_da} {#if r.f.unit}<span class="font-normal opacity-75">({r.f.unit})</span>{/if}</th>
              {#each r.cells as c}
                <td class="px-4 py-3">
                  {#if c}
                    <div class="flex flex-wrap items-center gap-2"><span class="font-mono">{formatObs(c.obs, null)}</span> <Evidence obs={c.obs} /></div>
                    {#if r.methodDiff}<div class="mt-1 text-xs opacity-80">Metode: {Object.entries(c.obs.context).map(([k, v]) => `${k}=${v}`).join(', ') || 'ikke angivet'}</div>{/if}
                  {:else}
                    <Unknown />
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        {/each}
      </tbody>
    </table>
  </div>
  <p class="text-sm text-muted-foreground">Markerede rækker viser forskelle. {#if rows.some((r) => r.methodDiff)}Hvor testmetode eller målegrænse afviger, vises metoden i cellen.{/if} Første kolonne bliver stående, når du ruller vandret.</p>
{/if}
