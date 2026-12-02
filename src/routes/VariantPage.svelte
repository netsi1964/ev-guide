<script lang="ts">
  import { app, catalog, idx, today } from '../lib/state.svelte';
  import { batteryLabel, dkk, formatObs, variantName, drivetrainLabel, modelKey } from '../lib/catalog';
  import { costFor } from '../lib/recommend';
  import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import { Button } from '$lib/components/ui/button';
  import Unknown from '../components/Unknown.svelte';
  import { Badge } from '$lib/components/ui/badge';
  import Evidence from '../components/Evidence.svelte';
  import Explain from '../components/Explain.svelte';
  import Notice from '../components/Notice.svelte';
  import CompareToggle from '../components/CompareToggle.svelte';
  import CarImage from '../components/CarImage.svelte';
  import PriceSource from '../components/PriceSource.svelte';
  import VideoLinks from '../components/VideoLinks.svelte';
  import * as Tabs from '$lib/components/ui/tabs';
  import ListChecks from '@lucide/svelte/icons/list-checks';
  import PlayCircle from '@lucide/svelte/icons/circle-play';
  import WishFit, { fitFor, type Fit } from '../components/WishFit.svelte';
  import { deriveWishes } from '../lib/profile';
  import type { Wish } from '../lib/types';

  let { id }: { id: string } = $props();
  const v = $derived(idx.variant(id));
  const offers = $derived(idx.offersByVariant.get(id) ?? []);
  const active = $derived(idx.price(id, today));
  const groups = [...new Set(catalog.facets.map((f) => f.group))];
  const videoCount = $derived(v ? (catalog.videos ?? []).filter((x) => x.model_key === modelKey(v)).length : 0);
  const cost = $derived(v ? costFor(idx, id, app.profile, today) : null);
  const sources = $derived(new Map(catalog.sources.map((s) => [s.source_id, s])));
  const orderStatus: Record<string, string> = { orderable: 'Kan bestilles', sold_out: 'Udsolgt', announced: 'Annonceret', discontinued: 'Udgået', unknown: 'Bestilling ikke dokumenteret' };
  // Brugerens krav og ønsker (fra Find min bil) holdt op mod netop denne variant.
  const fits = $derived.by(() => {
    if (!v) return [] as { wish: Wish; hard: boolean; fit: Fit }[];
    const { hard, prefs } = deriveWishes($state.snapshot(app.profile) as typeof app.profile);
    return [...hard.map((w) => ({ wish: w, hard: true })), ...prefs.map((w) => ({ wish: w, hard: false }))].map((x) => ({ ...x, fit: fitFor(idx, id, x.wish, today) }));
  });
  const fitsFor = (facetId: string) => fits.filter((f) => f.wish.facet_id === facetId);
  const tally = $derived({
    hardOk: fits.filter((f) => f.hard && f.fit.startsWith('pass')).length,
    hard: fits.filter((f) => f.hard).length,
    hardFail: fits.filter((f) => f.hard && f.fit.startsWith('fail')).length,
    prefOk: fits.filter((f) => !f.hard && f.fit.startsWith('pass')).length,
    pref: fits.filter((f) => !f.hard).length,
    unknown: fits.filter((f) => f.fit === 'unknown').length,
  });
  const applicability: Record<string, string> = { exact: 'gælder varianten', equivalent: 'teknisk ækvivalent variant', model_level: 'kun modelniveau' };
</script>

{#if !v}
  <h1>Variant ikke fundet</h1>
  <p>Linket peger på en variant, der ikke findes i kataloget.</p>
  <Button href="/explore">Udforsk biler</Button>
{:else}
  <div class="mx-auto max-w-6xl">
    <h1 class="mb-2">{variantName(v)}</h1>
    <p class="mt-0 text-muted-foreground">{v.generation} · {v.model_year ?? 'årgang ukendt'} · batteri {batteryLabel(v.battery_key)} · {drivetrainLabel(v)}</p>
    {#if v.status === 'discontinued'}
      <Notice class="my-3">Denne variant er udgået. Id'et bevares, så gamle sammenligningslinks virker.</Notice>
    {/if}
    <div class="mt-4 flex flex-wrap gap-2"><CompareToggle {id} primary /></div>
    <section aria-labelledby="fit-h" class="mt-6 rounded-lg border bg-surface-low p-4">
      {#if fits.length}
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="fit-h" class="m-0 text-base font-semibold">Dit behov: {#if tally.hard}{tally.hardOk} af {tally.hard} krav opfyldt{/if}{#if tally.hard && tally.pref}{' · '}{/if}{#if tally.pref}{tally.prefOk} af {tally.pref} ønsker passer{/if}{#if tally.unknown}{' · '}{tally.unknown} kan ikke afgøres{/if}</h2>
          <a href="/find" class="text-sm font-semibold">Ret dit behov</a>
        </div>
        {#if tally.hardFail}<p class="m-0 mt-1 text-sm text-destructive">Bilen opfylder ikke {tally.hardFail === 1 ? 'et af dine krav' : `${tally.hardFail} af dine krav`}.</p>{/if}
        <ul class="m-0 mt-3 flex list-none flex-wrap gap-2 p-0">{#each fits as f}<li><WishFit wish={f.wish} hard={f.hard} fit={f.fit} /></li>{/each}</ul>
      {:else}
        <h2 id="fit-h" class="m-0 text-base font-semibold">Passer bilen til dig?</h2>
        <p class="m-0 mt-1 text-sm text-muted-foreground">Beskriv dit behov i <a href="/find">Find min bil</a>, så viser hver egenskab her, om den opfylder dine krav og ønsker.</p>
      {/if}
    </section>

    <div class="mt-8 grid items-start gap-8 lg:grid-cols-2">
      <CarImage {id} credit="full" eager class="min-w-0" />
      <div class="grid min-w-0 gap-4">
        <section class="rounded-lg border bg-card p-6 max-sm:p-4" aria-labelledby="price-h">
          <h2 id="price-h" class="sr-only">Pris</h2>
          <div class="flex flex-wrap items-start justify-between gap-3">
            <p class="m-0 font-serif text-[34px] leading-[42px] font-bold tabular-nums">{active ? dkk(active.price) : 'Ingen gældende pris'}</p>
            <Badge variant={v.order_status === 'orderable' ? 'success' : v.order_status === 'announced' ? 'info' : 'unknown'}>{orderStatus[v.order_status]}</Badge>
          </div>
          {#if active}<p class="mt-1 mb-4 text-sm text-muted-foreground">{active.delivery_known ? 'inkl. levering' : 'leveringsomkostning ukendt'} · kontrolleret {active.offer.checked_at.slice(0, 10)}</p>{/if}
          {#if active && !active.official}
            <p class="mt-0 mb-4 flex flex-wrap items-center gap-2 text-sm"><PriceSource publisher={active.publisher} /> <span class="text-muted-foreground">Importørens egen pris er ikke fundet. Prisen er fra en anden kilde og kan afvige – kontrollér den hos forhandleren.</span></p>
          {/if}
          <div class="overflow-x-auto border-t">
            <table class="w-full text-sm">
              <thead><tr class="text-left"><th class="py-2 pr-3 font-semibold">Type</th><th class="py-2 pr-3 font-semibold">Pris</th><th class="py-2 pr-3 font-semibold">Gyldighed</th><th class="py-2 font-semibold">Status</th></tr></thead>
              <tbody>
                {#each offers as o}
                  {@const expired = o.valid_until && o.valid_until < today}
                  <tr class="border-t align-top">
                    <th scope="row" class="py-2 pr-3 text-left font-normal">{o.kind === 'list' ? 'Listepris' : o.kind === 'campaign' ? 'Kampagne' : 'Kampagne (kræver finansiering)'}</th>
                    <td class="py-2 pr-3 whitespace-nowrap tabular-nums">{dkk(o.price_dkk)}</td>
                    <td class="py-2 pr-3 font-mono text-xs whitespace-nowrap">{o.valid_from ?? '—'} → {o.valid_until ?? '—'}</td>
                    <td class="py-2">{#if expired}<span class="font-semibold text-warning">⌛ {o.kind === 'list' ? 'Prisliste udløbet' : 'Udløbet'}</span>{:else}<span class="font-semibold text-success">✓ Gældende</span>{/if}</td>
                  </tr>
                  {@const src = sources.get(o.source_id)}
                  <tr><td colspan="4" class="pb-2 text-xs text-muted-foreground">
                    {#if o.conditions}{o.conditions}{' '}{/if}Kilde: <a href={src?.url} rel="noopener noreferrer">{src?.publisher ?? o.source_id}</a>{#if !idx.officialOffer(o)}{' '}<strong class="text-warning-foreground">(ikke importøren)</strong>{/if}
                  </td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>
        <section class="rounded-lg border bg-surface-low p-6 max-sm:p-4" aria-labelledby="eco-h">
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="eco-h" class="m-0 text-base font-semibold">Ejerøkonomi ({app.profile.horizon_months} mdr., {(app.profile.expected_usage.km_per_year ?? 0).toLocaleString('da-DK')} km/år)</h2>
            <a href="/find" class="text-sm font-semibold">Tilpas din profil</a>
          </div>
          {#if cost?.cost}
            <p class="mb-3 text-lg">Ca. <strong>{dkk(cost.cost.monthly)} pr. måned</strong> · ca. {dkk(cost.cost.total)} i alt (skøn)</p>
            {#each cost.notes as n}<p class="my-2 flex gap-2 rounded-md bg-warning-bg px-3 py-2 text-sm text-warning-foreground"><TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {n}</p>{/each}
          {:else}<p class="text-muted-foreground">{cost?.notes.join(' ')}</p>{/if}
        </section>
      </div>
    </div>

    <Tabs.Root defaultValue="specs" class="mt-10">
      <Tabs.List aria-label="Om bilen">
        <Tabs.Tab value="specs"><ListChecks aria-hidden="true" /> Egenskaber</Tabs.Tab>
        <Tabs.Tab value="video"><PlayCircle aria-hidden="true" /> Videoer{#if videoCount}{' '}<span class="rounded-full bg-surface-low px-2 text-xs tabular-nums">{videoCount}</span>{/if}</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="specs">
    {#each groups as g, gi}
      {@const fs = catalog.facets.filter((f) => f.group === g)}
      <section aria-labelledby="g-{gi}">
        <h2 id="g-{gi}">{gi + 1}. {g}</h2>
        <div class="overflow-hidden rounded-lg border bg-card">
          <div class="hidden grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)] gap-4 bg-surface-low px-4 py-3 text-sm font-semibold md:grid" aria-hidden="true">
            <span>Egenskab</span><span>Værdi</span><span>Evidens</span><span>Kilde og kontekst</span>
          </div>
          <ul class="m-0 list-none p-0">
            {#each fs as f (f.facet_id)}
              {@const obs = idx.observations(id, f.facet_id)}
              <li class="grid gap-x-4 gap-y-2 border-t px-4 py-4 first:border-t-0 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)] md:first:border-t">
                <div>
                  <h3 class="m-0 text-base font-semibold">{f.label_da}</h3>
                  <Explain label="Forklaring" small><p class="m-0 text-sm text-muted-foreground">{f.definition_da} {f.practical_da}</p></Explain>
                  {#each fitsFor(f.facet_id) as x}<div class="mt-1"><WishFit wish={x.wish} hard={x.hard} fit={x.fit} /></div>{/each}
                  {#if fits.length && !fitsFor(f.facet_id).length}<p class="m-0 mt-1 text-xs text-muted-foreground">Dit behov: intet krav eller ønske til dette</p>{/if}
                </div>
                {#if obs.length}
                  <div class="font-mono text-sm">{#each obs as o}<div class="min-h-6">{o.value === null ? 'Ukendt' : formatObs(o, o.unit)}</div>{/each}</div>
                  <div class="flex flex-col items-start gap-1">{#each obs as o}<Evidence obs={o} />{/each}</div>
                  <div class="text-sm text-muted-foreground">
                    {#each obs as o}
                      <p class="m-0 mb-1">
                        {#if o.value === null}Ukendt: {o.missing_reason ?? 'ukendt grund'}. {/if}
                        <a href={sources.get(o.source_id)?.url} rel="noopener noreferrer">{sources.get(o.source_id)?.publisher ?? o.source_id}</a>
                        · kontrolleret {o.checked_at.slice(0, 10)} · {applicability[o.applicability] ?? 'variantmatch uafklaret'}
                        {#if Object.keys(o.context).length}· {Object.entries(o.context).map(([k, x]) => `${k}: ${x}`).join(', ')}{/if}
                      </p>
                    {/each}
                  </div>
                {:else}
                  <div><Unknown /></div>
                  <div class="text-sm text-muted-foreground md:col-span-2">Ingen observation i kataloget.</div>
                {/if}
              </li>
            {/each}
          </ul>
        </div>
      </section>
    {/each}
      </Tabs.Panel>
      <Tabs.Panel value="video">
        <h2 class="sr-only">Videoer om {v.brand} {v.model}</h2>
        <VideoLinks brand={v.brand} model={v.model} />
      </Tabs.Panel>
    </Tabs.Root>
  </div>
{/if}
