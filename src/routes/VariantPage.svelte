<script lang="ts">
  import { app, catalog, idx, today } from '../lib/state.svelte';
  import { dkk, formatValue, variantName, drivetrainLabel } from '../lib/catalog';
  import { costFor } from '../lib/recommend';
  import * as Card from '$lib/components/ui/card';
  import * as Table from '$lib/components/ui/table';
  import { Badge } from '$lib/components/ui/badge';
  import Evidence from '../components/Evidence.svelte';
  import Explain from '../components/Explain.svelte';
  import Notice from '../components/Notice.svelte';
  import CompareToggle from '../components/CompareToggle.svelte';
  import CarImage from '../components/CarImage.svelte';

  let { id }: { id: string } = $props();
  const v = $derived(idx.variant(id));
  const offers = $derived(idx.offersByVariant.get(id) ?? []);
  const active = $derived(idx.price(id, today));
  const groups = [...new Set(catalog.facets.map((f) => f.group))];
  const cost = $derived(v ? costFor(idx, id, app.profile, today) : null);
  const sources = $derived(new Map(catalog.sources.map((s) => [s.source_id, s])));
  const orderStatus: Record<string, string> = { orderable: 'kan bestilles (ifølge importøren)', sold_out: 'udsolgt', announced: 'annonceret', discontinued: 'udgået', unknown: 'ikke dokumenteret' };
  const applicability: Record<string, string> = { exact: 'gælder varianten', equivalent: 'teknisk ækvivalent variant', model_level: 'kun modelniveau' };
</script>

{#if !v}
  <h1>Variant ikke fundet</h1>
  <p>Linket peger på en variant, der ikke findes i kataloget. <a href="/explore">Udforsk biler</a></p>
{:else}
  <div class="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
    <div>
      <h1>{variantName(v)}</h1>
      <p class="text-muted-foreground">{v.generation} · {v.model_year ?? 'årgang ukendt'} · batteri {v.battery_key} · {drivetrainLabel(v)}</p>
    </div>
    <CarImage {id} credit="full" eager />
  </div>
  {#if v.status === 'discontinued'}
    <Notice class="my-3">Denne variant er udgået. Id'et bevares, så gamle sammenligningslinks virker.</Notice>
  {/if}
  <div class="flex flex-wrap gap-2"><CompareToggle {id} size="default" /></div>

  <h2>Pris</h2>
  {#if active}
    <p><strong class="text-xl">{dkk(active.price)}</strong> {active.delivery_known ? 'inkl. levering' : '(leveringsomkostning ukendt)'} · kontrolleret {active.offer.checked_at.slice(0, 10)}</p>
  {:else}<p>Ingen gældende pris.</p>{/if}
  <Card.Root class="py-0">
    <Table.Root>
      <Table.Header class="bg-muted/60">
        <Table.Row><Table.Head>Tilbud</Table.Head><Table.Head>Pris</Table.Head><Table.Head>Gyldighed</Table.Head><Table.Head>Vilkår</Table.Head><Table.Head>Status</Table.Head></Table.Row>
      </Table.Header>
      <Table.Body>
        {#each offers as o}
          {@const expired = o.valid_until && o.valid_until < today}
          <Table.Row>
            <Table.Head scope="row">{o.kind === 'list' ? 'Listepris' : o.kind === 'campaign' ? 'Kampagne' : 'Kampagne (kræver finansiering)'}</Table.Head>
            <Table.Cell>{dkk(o.price_dkk)}</Table.Cell>
            <Table.Cell>{o.valid_from ?? '—'} → {o.valid_until ?? '—'}</Table.Cell>
            <Table.Cell class="min-w-48 whitespace-normal">{o.conditions ?? '—'}</Table.Cell>
            <Table.Cell>
              {#if expired}
                <Badge class="h-auto whitespace-normal border-warning-border bg-warning-bg text-warning">⌛ {o.kind === 'list' ? 'Prisliste udløbet – pris ikke bekræftet' : 'Udløbet'}</Badge>
              {:else}
                <Badge variant="secondary" class="text-success">✓ Gældende</Badge>
              {/if}
            </Table.Cell>
          </Table.Row>
        {/each}
      </Table.Body>
    </Table.Root>
  </Card.Root>
  <p class="text-sm text-muted-foreground">Bestillingsstatus: {orderStatus[v.order_status]}</p>

  <h2>Ejerøkonomi ({app.profile.horizon_months} mdr., {(app.profile.expected_usage.km_per_year ?? 0).toLocaleString('da-DK')} km/år)</h2>
  {#if cost?.cost}
    <p><strong>{dkk(cost.cost.monthly)} pr. måned</strong> · {dkk(cost.cost.total)} i alt (skøn ud fra dine standardantagelser). <a href="/find">Tilpas din profil</a></p>
    {#each cost.notes as n}<p class="text-sm text-muted-foreground">⚠ {n}</p>{/each}
  {:else}<p class="text-muted-foreground">{cost?.notes.join(' ')}</p>{/if}

  {#each groups as g}
    {@const fs = catalog.facets.filter((f) => f.group === g)}
    <h2>{g}</h2>
    <Card.Root class="py-0">
      <Table.Root>
        <Table.Header class="bg-muted/60">
          <Table.Row><Table.Head>Egenskab</Table.Head><Table.Head>Værdi</Table.Head><Table.Head>Evidens</Table.Head><Table.Head>Kilde og kontekst</Table.Head></Table.Row>
        </Table.Header>
        <Table.Body>
          {#each fs as f}
            {@const obs = idx.observations(id, f.facet_id)}
            <Table.Row class="align-top">
              <Table.Head scope="row" class="h-auto min-w-44 py-2 align-top whitespace-normal">
                {f.label_da}
                <Explain label="Forklaring" small><p class="text-sm font-normal">{f.definition_da} {f.practical_da}</p></Explain>
              </Table.Head>
              {#if obs.length}
                <Table.Cell class="align-top">{#each obs as o}<div>{formatValue(o.value, o.unit)}</div>{/each}</Table.Cell>
                <Table.Cell class="align-top">{#each obs as o}<div><Evidence obs={o} /></div>{/each}</Table.Cell>
                <Table.Cell class="min-w-64 align-top text-sm whitespace-normal">
                  {#each obs as o}
                    <div>
                      {#if o.value === null}Ukendt: {o.missing_reason ?? 'ukendt grund'}.{/if}
                      <a href={sources.get(o.source_id)?.url} rel="noopener noreferrer">{sources.get(o.source_id)?.publisher ?? o.source_id}</a>,
                      kontrolleret {o.checked_at.slice(0, 10)}, {applicability[o.applicability] ?? 'variantmatch uafklaret'}
                      {#if Object.keys(o.context).length}· {Object.entries(o.context).map(([k, x]) => `${k}: ${x}`).join(', ')}{/if}
                    </div>
                  {/each}
                </Table.Cell>
              {:else}
                <Table.Cell class="align-top">Ukendt</Table.Cell><Table.Cell class="align-top">—</Table.Cell><Table.Cell class="align-top text-sm">Ingen observation i kataloget.</Table.Cell>
              {/if}
            </Table.Row>
          {/each}
        </Table.Body>
      </Table.Root>
    </Card.Root>
  {/each}
{/if}
