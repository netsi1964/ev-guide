<script lang="ts">
  import { app, idx, today } from '../lib/state.svelte';
  import { dkk } from '../lib/catalog';
  import { recommend, type Candidate } from '../lib/recommend';
  import { annualKm, validMix } from '../lib/economics';
  import { WISH_DEFS, defaultProfile, expectedKm } from '../lib/profile';
  import type { Importance } from '../lib/types';
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import * as Card from '$lib/components/ui/card';
  import * as RadioGroup from '$lib/components/ui/radio-group';
  import * as Table from '$lib/components/ui/table';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { Input } from '$lib/components/ui/input';
  import { Label } from '$lib/components/ui/label';
  import { NativeSelect, NativeSelectOption } from '$lib/components/ui/native-select';
  import { Progress } from '$lib/components/ui/progress';
  import { Slider } from '$lib/components/ui/slider';
  import CheckField from '../components/CheckField.svelte';
  import CompareToggle from '../components/CompareToggle.svelte';
  import Explain from '../components/Explain.svelte';
  import FormField from '../components/FormField.svelte';
  import Notice from '../components/Notice.svelte';
  import { cn } from '$lib/utils';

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
  <Card.Root class={cn('text-base', primary && 'ring-2 ring-primary')}>
    <Card.Header>
      <Badge variant={primary ? 'default' : 'secondary'}>{c.role ?? 'Alternativ'}</Badge>
      <Card.Title class="text-lg"><a href="/variant/{c.variant_id}">{c.name}</a> · {dkk(c.price)}</Card.Title>
      {#if c.cost}<Card.Description class="text-base"><strong class="text-foreground">{dkk(c.cost.monthly)}</strong> pr. måned · {dkk(c.cost.total)} over {p.horizon_months} mdr.</Card.Description>{/if}
    </Card.Header>
    <Card.Content>
      <h4>Vigtigste grunde</h4>
      <ul>{#each c.reasons as r}<li>{r}</li>{/each}</ul>
      {#if c.compromises.length}<h4>Kompromiser</h4><ul>{#each c.compromises as r}<li>{r}</li>{/each}</ul>{/if}
      <h4>Antagelser</h4>
      <ul class="text-sm">
        <li>Forbrug vægtet efter {pct(p.highway_share)} % motorvej og {pct(p.winter_share)} % vinter. {c.cost_notes.join(' ')}</li>
        <li>Restværdi {p.assumptions.residual_pct_ev} % af anskaffelsen; energipriser og øvrige poster er dine redigerbare skøn.</li>
        {#if c.total_prefs}<li>{c.assessed} af {c.total_prefs} valgte præferencer kunne vurderes med dokumenteret data.</li>{/if}
      </ul>
      <h4>Tjek på prøveturen</h4>
      <ul class="text-sm">{#each c.checks as r}<li>{r}</li>{/each}</ul>
      <Explain label="Beregningsgrundlag" class="mt-3">
        {#if c.cost}
          <Table.Root class="max-w-md">
            <Table.Body>
              {#each [['Værditab', c.cost.depreciation], ['Finansiering (netto)', c.cost.financing], [`Energi (${Math.round(c.cost.energy_kwh_total).toLocaleString('da-DK')} kWh)`, c.cost.energy], ['Afgift', c.cost.tax], ['Forsikring', c.cost.insurance], ['Service og dæk', c.cost.service_tires], ['Installation (særskilt)', c.cost.installation], ['Abonnement (særskilt)', c.cost.subscription]] as [k, val]}
                <Table.Row><Table.Head scope="row" class="font-normal">{k}</Table.Head><Table.Cell class="text-right">{dkk(val as number)}</Table.Cell></Table.Row>
              {/each}
              <Table.Row><Table.Head scope="row">I alt</Table.Head><Table.Cell class="text-right font-semibold">{dkk(c.cost.total)}</Table.Cell></Table.Row>
            </Table.Body>
          </Table.Root>
        {/if}
        <p class="text-sm"><a href="/variant/{c.variant_id}">Se kilder og metode for hver værdi</a></p>
      </Explain>
    </Card.Content>
    <Card.Footer><CompareToggle id={c.variant_id} /></Card.Footer>
  </Card.Root>
{/snippet}

{#snippet num(id: string, label: string, get: () => number | null | undefined, put: (v: number | null) => void, opts: { hint?: string; min?: number; max?: number; step?: number | string } = {})}
  <FormField {id} {label} hint={opts.hint}>
    <Input {id} type="number" inputmode="decimal" min={opts.min ?? 0} max={opts.max} step={opts.step} aria-describedby={opts.hint ? `${id}-hint` : undefined}
      value={get() ?? ''} oninput={(e) => put(e.currentTarget.value === '' ? null : Number(e.currentTarget.value))} />
  </FormField>
{/snippet}

<h1>Find min bil</h1>
{#if app.storage !== 'ok'}<Notice role="alert" class="mb-3">Lokal lagring er {app.storage === 'full' ? 'fuld' : 'blokeret'} – din profil gemmes ikke.</Notice>{/if}
<p class="m-0 text-sm text-muted-foreground" id="status">Trin {pos + 1} af {visible.length}</p>
<Progress class="mt-2 mb-6" value={pos + 1} max={visible.length} aria-label="Fremdrift" aria-valuetext="Trin {pos + 1} af {visible.length}" />

<Card.Root class="text-base">
<Card.Content>
{#if step === 'today'}
  <h2 class="mt-0">Din kørsel i dag</h2>
  <CheckField id="first-time" label="Jeg har ingen bil i dag (førstegangskøber)" bind:checked={p.first_time_buyer} />
  {#if !p.first_time_buyer}
    {@render num('cur-km', 'Km pr. år', () => p.current_usage?.km_per_year, (v) => { p.current_usage = { km_per_year: v, km_per_week: null, extra_trips_per_year: null, extra_trip_km: null, longest_trip_km: p.current_usage?.longest_trip_km ?? null }; }, { hint: 'Tom = «Ved ikke». Du kan beregne det i næste trin.' })}
    {@render num('cur-longest', 'Længste almindelige tur (km)', () => p.current_usage?.longest_trip_km, (v) => { p.current_usage = { km_per_year: p.current_usage?.km_per_year ?? null, km_per_week: null, extra_trips_per_year: null, extra_trip_km: null, longest_trip_km: v }; })}
    <CheckField id="with-car" label="Brug min nuværende bil som økonomisk reference" checked={withCar} onCheckedChange={toggleCar} />
    {#if p.current_car}
      {@const car = p.current_car}
      <fieldset class="mt-4 rounded-lg border p-4">
        <legend class="px-1 font-semibold">Nuværende bil (ingen nummerplade nødvendig)</legend>
        <FormField id="fuel" label="Drivmiddel">
          <NativeSelect id="fuel" bind:value={car.fuel}>
            <NativeSelectOption value="petrol">Benzin</NativeSelectOption><NativeSelectOption value="diesel">Diesel</NativeSelectOption><NativeSelectOption value="hybrid">Hybrid</NativeSelectOption><NativeSelectOption value="ev">Elbil</NativeSelectOption>
          </NativeSelect>
        </FormField>
        <div class="grid gap-x-6 sm:grid-cols-2">
          <FormField id="car-sale" label="Salgsværdi i dag (kr.)" hint="Historisk købspris og afdrag indgår ikke."><Input id="car-sale" type="number" min="0" aria-describedby="car-sale-hint" bind:value={car.sale_value_today} /></FormField>
          <FormField id="car-resid" label="Forventet restværdi ved skiftet horisont (kr.)"><Input id="car-resid" type="number" min="0" bind:value={car.residual_at_horizon} /></FormField>
          <FormField id="car-cons" label="Forbrug ({car.fuel === 'ev' ? 'kWh' : 'l'}/100 km)"><Input id="car-cons" type="number" step="0.1" min="0" bind:value={car.consumption} /></FormField>
          <FormField id="car-tax" label="Afgift pr. år (kr.)"><Input id="car-tax" type="number" min="0" bind:value={car.tax_per_year} /></FormField>
          <FormField id="car-ins" label="Forsikring pr. år (kr.)"><Input id="car-ins" type="number" min="0" bind:value={car.insurance_per_year} /></FormField>
          <FormField id="car-serv" label="Service og reparation pr. år (kr.)"><Input id="car-serv" type="number" min="0" bind:value={car.service_per_year} /></FormField>
          <FormField id="car-tires" label="Dæk pr. år (kr.)"><Input id="car-tires" type="number" min="0" bind:value={car.tires_per_year} /></FormField>
          <FormField id="car-fin" label="Resterende renter og gebyrer (kr.)"><Input id="car-fin" type="number" min="0" bind:value={car.remaining_financing_cost} /></FormField>
        </div>
      </fieldset>
    {/if}
  {/if}
{:else if step === 'expected'}
  <h2 class="mt-0">Forventet kørsel fremover</h2>
  {#if !p.first_time_buyer && p.current_usage?.km_per_year}
    <CheckField id="reuse" label="Genbrug mit nuværende kilometertal ({p.current_usage.km_per_year.toLocaleString('da-DK')} km/år)" checked={reuse} onCheckedChange={(c) => { reuse = c; reuseUsage(); }} />
  {/if}
  {#if !reuse || p.first_time_buyer || !p.current_usage?.km_per_year}
    <fieldset class="my-4">
      <legend class="mb-2 font-semibold">Sådan angiver du kørslen</legend>
      <RadioGroup.Root bind:value={mode} class="gap-2">
        <div class="flex min-h-9 items-center gap-3"><RadioGroup.Item value="direct" id="mode-direct" /><Label for="mode-direct">Indtast km pr. år</Label></div>
        <div class="flex min-h-9 items-center gap-3"><RadioGroup.Item value="week" id="mode-week" /><Label for="mode-week">Beregn ud fra typisk uge + ekstra ture</Label></div>
      </RadioGroup.Root>
    </fieldset>
    {#if mode === 'direct'}
      <FormField id="exp-km" label="Km pr. år"><Input id="exp-km" type="number" min="0" bind:value={p.expected_usage.km_per_year} /></FormField>
    {:else}
      <FormField id="exp-week" label="Typisk uge (km)"><Input id="exp-week" type="number" min="0" bind:value={p.expected_usage.km_per_week} /></FormField>
      <FormField id="exp-trips" label="Ekstra lange ture pr. år" hint="Tælles oven i ugerne (48 uger regnet), så de ikke tælles to gange."><Input id="exp-trips" type="number" min="0" aria-describedby="exp-trips-hint" bind:value={p.expected_usage.extra_trips_per_year} /></FormField>
      <FormField id="exp-tripkm" label="Km pr. ekstra tur (tur-retur)"><Input id="exp-tripkm" type="number" min="0" bind:value={p.expected_usage.extra_trip_km} /></FormField>
      <p>Beregnet: <strong>{annualKm({ km_per_week: p.expected_usage.km_per_week ?? 0, extra_trips_per_year: p.expected_usage.extra_trips_per_year ?? 0, extra_trip_km: p.expected_usage.extra_trip_km ?? 0 }).toLocaleString('da-DK')} km/år</strong></p>
    {/if}
  {/if}
  <FormField id="exp-longest" label="Længste almindelige tur (km)"><Input id="exp-longest" type="number" min="0" bind:value={p.expected_usage.longest_trip_km} /></FormField>
  <div class="my-5 max-w-md space-y-3">
    <p class="m-0 text-sm font-medium" id="hw-label">Andel motorvej: {pct(p.highway_share)} %</p>
    <Slider type="single" bind:value={p.highway_share} min={0} max={1} step={0.05} thumbLabel="Andel motorvej" />
  </div>
  <div class="my-5 max-w-md space-y-3">
    <p class="m-0 text-sm font-medium">Andel vinterkørsel: {pct(p.winter_share)} %</p>
    <Slider type="single" bind:value={p.winter_share} min={0} max={1} step={0.05} thumbLabel="Andel vinterkørsel" />
  </div>
  <FormField id="horizon" label="Ejertid (måneder)">
    <NativeSelect id="horizon" value={String(p.horizon_months)} onchange={(e) => (p.horizon_months = Number(e.currentTarget.value))}>
      {#each [24, 36, 48, 60, 72] as m}<NativeSelectOption value={String(m)}>{m}</NativeSelectOption>{/each}
    </NativeSelect>
  </FormField>
{:else if step === 'budget'}
  <h2 class="mt-0">Budget</h2>
  {@render num('max-price', 'Højeste kontantpris (kr.)', () => p.budget.max_price_dkk, (v) => (p.budget.max_price_dkk = v), { hint: 'Tom = ingen grænse / «Ved ikke».', step: 5000 })}
  <FormField id="fin-cost" label="Nettofinansieringsomkostning over ejertiden (kr.)" hint="Renter og gebyrer. 0 ved kontantkøb. Finansieringskampagner medtages kun, hvis du angiver et beløb over 0.">
    <Input id="fin-cost" type="number" min="0" aria-describedby="fin-cost-hint" bind:value={p.assumptions.financing_net_cost} />
  </FormField>
{:else if step === 'charging'}
  <h2 class="mt-0">Opladning</h2>
  <p class="text-muted-foreground">Fordel din energi mellem ladeformer. Summen skal være 100 %.</p>
  <div class="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
    <FormField id="mix-home" label="Hjemme (%)"><Input id="mix-home" type="number" min="0" max="100" bind:value={p.charging_mix.home} /></FormField>
    <FormField id="mix-work" label="Arbejde (%)"><Input id="mix-work" type="number" min="0" max="100" bind:value={p.charging_mix.work} /></FormField>
    <FormField id="mix-ac" label="Offentlig AC (%)"><Input id="mix-ac" type="number" min="0" max="100" bind:value={p.charging_mix.public_ac} /></FormField>
    <FormField id="mix-dc" label="Hurtigladning (%)"><Input id="mix-dc" type="number" min="0" max="100" bind:value={p.charging_mix.dc} /></FormField>
  </div>
  <p role={mixOk ? undefined : 'alert'}>
    <Badge variant={mixOk ? 'secondary' : 'destructive'} class={cn('text-sm', mixOk && 'text-success')}>{mixOk ? '✓' : '✗'} Sum: {mixSum} %</Badge>
  </p>
  <Explain label="Priser pr. kWh (skøn – ret til dine egne)" open class="my-4">
    <div class="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
      <FormField id="kwh-home" label="Hjemme"><Input id="kwh-home" type="number" step="0.1" bind:value={p.assumptions.price_kwh.home} /></FormField>
      <FormField id="kwh-work" label="Arbejde"><Input id="kwh-work" type="number" step="0.1" bind:value={p.assumptions.price_kwh.work} /></FormField>
      <FormField id="kwh-ac" label="Offentlig AC"><Input id="kwh-ac" type="number" step="0.1" bind:value={p.assumptions.price_kwh.public_ac} /></FormField>
      <FormField id="kwh-dc" label="Hurtigladning"><Input id="kwh-dc" type="number" step="0.1" bind:value={p.assumptions.price_kwh.dc} /></FormField>
    </div>
  </Explain>
  <FormField id="install" label="Installation af ladeboks (kr., vises særskilt)"><Input id="install" type="number" min="0" bind:value={p.assumptions.installation_dkk} /></FormField>
  <FormField id="subscr" label="Ladeabonnement (kr./md., vises særskilt)"><Input id="subscr" type="number" min="0" bind:value={p.assumptions.subscription_per_month} /></FormField>
{:else if step === 'family'}
  <h2 class="mt-0">Familie, sæder og bagage</h2>
  <p class="text-muted-foreground">Tom = «Ved ikke». Ukendt bekræfter aldrig et krav.</p>
  <FormField id="seats" label="Antal sæder du skal bruge"><Input id="seats" type="number" min="1" max="9" bind:value={p.answers.seats} /></FormField>
  <FormField id="isofix" label="ISOFIX-pladser (børnesæder)"><Input id="isofix" type="number" min="0" max="4" bind:value={p.answers.isofix} /></FormField>
  <FormField id="trunk" label="Bagagerum mindst (liter)" hint="Fx 400 l til klapvogn, 500 l til hundebur."><Input id="trunk" type="number" min="0" aria-describedby="trunk-hint" bind:value={p.answers.trunk_l} /></FormField>
  <CheckField id="rear" label="Høje bagsædepassagerer (benplads er en præference)" checked={p.answers.imp_rear_space === 'preference'} onCheckedChange={(c) => (p.answers.imp_rear_space = c ? 'preference' : 'none')} />
{:else if step === 'parking'}
  <h2 class="mt-0">Parkering og træk</h2>
  <FormField id="pw" label="Største bredde du kan parkere (mm, uden spejle)"><Input id="pw" type="number" min="0" bind:value={p.answers.parking_width_mm} /></FormField>
  <FormField id="pl" label="Største længde (mm)" hint="Garage/carport. Tom = «Ved ikke»."><Input id="pl" type="number" min="0" aria-describedby="pl-hint" bind:value={p.answers.max_length_mm} /></FormField>
  <FormField id="ph" label="Største højde (mm)" hint="Fx p-hus eller garageport."><Input id="ph" type="number" min="0" aria-describedby="ph-hint" bind:value={p.answers.max_height_mm} /></FormField>
  <FormField id="tow" label="Træk: vægt på anhænger/campingvogn (kg, med bremser)" hint="0 eller tom = intet træk."><Input id="tow" type="number" min="0" aria-describedby="tow-hint" bind:value={p.answers.tow_kg} /></FormField>
  <CheckField id="nostop" label="Min længste tur ({p.expected_usage.longest_trip_km ?? '?'} km) skal kunne køres uden ladestop om vinteren" checked={p.answers.no_stop_trip === true} onCheckedChange={(c) => (p.answers.no_stop_trip = c)} />
{:else if step === 'priorities'}
  <h2 class="mt-0">Hvad betyder mest?</h2>
  <p class="text-muted-foreground">Vælg for hvert ønske om det er et krav, en præference eller uden betydning.</p>
  {#each WISH_DEFS.filter((d) => ['fast_charge', 'winter_range', 'ncap', 'rear_space', 'efficiency', 'small_turning'].includes(d.key)) as d}
    <FormField id="imp-{d.key}" label={d.label_da}>
      <NativeSelect id="imp-{d.key}" value={imp(d.key, d.defaultImportance)} onchange={(e) => (p.answers[`imp_${d.key}`] = e.currentTarget.value)}>
        <NativeSelectOption value="requirement">Krav</NativeSelectOption><NativeSelectOption value="preference">Præference</NativeSelectOption><NativeSelectOption value="none">Uden betydning</NativeSelectOption>
      </NativeSelect>
    </FormField>
  {/each}
  {#if p.charging_mix.home < 50}<p class="text-sm">Du lader mest uden for hjemmet – hurtig hurtigopladning er forvalgt som præference.</p>{/if}
{:else if rec}
  <h2 class="mt-0">Dit resultat</h2>
  <p class="text-sm text-muted-foreground">Katalogversion {rec.catalog_version}. Samme input og katalog giver altid samme resultat. Ingen betalte placeringer.</p>
  <div class="mb-4 rounded-lg bg-muted/60 p-4">
    <div><strong>Dine krav:</strong>
    {#if rec.hard.length}<ul>{#each rec.hard as h}<li>{h.label_da}</li>{/each}</ul>{:else}<span> ingen</span>{/if}</div>
    <div class="mt-2"><strong>Præferencer:</strong>
    {#if rec.prefs.length}<ul>{#each rec.prefs as h}<li>{h.label_da}</li>{/each}</ul>{:else}<span> ingen</span>{/if}</div>
    {#if p.relaxed.length}<p class="text-sm">Godkendte lempelser: {p.relaxed.join(', ')} <Button variant="outline" size="sm" onclick={() => (p.relaxed = [])}>Fortryd lempelser</Button></p>{/if}
    <p class="text-sm">{#if rec.coverage.total}Vurderbare præferencer: {rec.coverage.assessed} af {rec.coverage.total}.{/if} {#if rec.coverage.may_change_ranking}<strong class="text-warning">⚠ Manglende oplysninger kan ændre rangeringen.</strong>{/if}</p>
  </div>
  {#if rec.primary}
    {@render candidate(rec.primary, true)}
    {#if rec.alternatives.length}
      <h2>Reelle alternativer</h2>
      <div class="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">{#each rec.alternatives as c}{@render candidate(c, false)}{/each}</div>
    {/if}
  {:else}
    <div class="rounded-lg border p-4" role="status">
      <h3 class="mt-0">Ingen egnede biler</h3>
      <p>Ingen variant opfylder alle krav med dokumenteret data.</p>
      {#each rec.relaxations as r}
        <p class="flex flex-wrap items-center gap-2">{r.consequence_da} <Button variant="outline" size="sm" onclick={() => relax(r.key)}>Godkend lempelse</Button></p>
      {/each}
      {#if !rec.relaxations.length}<p>Prøv at ændre et krav eller <a href="/explore">udforsk selv</a>.</p>{/if}
    </div>
  {/if}
  {#if rec.undocumented_only.length}
    <Explain label="Biler der mangler dokumentation ({rec.undocumented_only.length})" class="mt-4">
      <ul>{#each rec.undocumented_only as u}<li><a href="/variant/{u.variant_id}">{u.name}</a>: kan ikke bekræfte {u.undocumented.map((x) => x.label_da).join('; ')}</li>{/each}</ul>
    </Explain>
  {/if}
  {#if rec.blocked.length}
    <Explain label="Biler der ikke opfylder dine krav ({rec.blocked.length})" class="mt-2">
      <ul>{#each rec.blocked as u}<li>{u.name}: ✗ {u.failed.map((x) => x.label_da).join('; ')}</li>{/each}</ul>
    </Explain>
  {/if}
  <p class="mt-4"><Button variant="destructive" size="sm" onclick={restart}>Start forfra og slet profil</Button></p>
{/if}
</Card.Content>
</Card.Root>

<div class="mt-6 flex flex-wrap gap-3">
  {#if pos > 0}<Button variant="outline" onclick={back}><ArrowLeft aria-hidden="true" /> Tilbage</Button>{/if}
  {#if step !== 'result'}
    <Button onclick={next} disabled={step === 'charging' && !mixOk}>{step === 'priorities' ? 'Se resultat' : 'Næste'} <ArrowRight aria-hidden="true" /></Button>
    {#if ['family', 'parking', 'priorities'].includes(step)}<Button variant="ghost" onclick={next}>Spring over</Button>{/if}
  {/if}
</div>
