<script lang="ts">
  import { app, idx, today } from '../lib/state.svelte';
  import { dkk } from '../lib/catalog';
  import { recommend, type Candidate } from '../lib/recommend';
  import { annualKm, validMix } from '../lib/economics';
  import { WISH_DEFS, defaultProfile, expectedKm } from '../lib/profile';
  import type { Importance } from '../lib/types';
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
  import CircleCheck from '@lucide/svelte/icons/circle-check';
  import CircleX from '@lucide/svelte/icons/circle-x';
  import { SegmentedControl } from '$lib/components/ui/segmented-control';
  import * as RadioGroup from '$lib/components/ui/radio-group';
  import ShareProfile from '../components/ShareProfile.svelte';
  import * as Table from '$lib/components/ui/table';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { Label } from '$lib/components/ui/label';
  import { Select } from '$lib/components/ui/select';
  import { NumberInput } from '$lib/components/ui/number-input';
  import { Progress } from '$lib/components/ui/progress';
  import { Slider } from '$lib/components/ui/slider';
  import CheckField from '../components/CheckField.svelte';
  import CompareToggle from '../components/CompareToggle.svelte';
  import Explain from '../components/Explain.svelte';
  import FormField from '../components/FormField.svelte';
  import Notice from '../components/Notice.svelte';
  import { cn } from '$lib/utils';

  const p = app.profile;
  const STEP_TITLES: Record<Step, string> = {
    today: 'Din kørsel i dag',
    expected: 'Forventet kørsel fremover',
    budget: 'Budget',
    charging: 'Opladning',
    family: 'Familie, sæder og bagage',
    parking: 'Parkering og træk',
    priorities: 'Hvad betyder mest?',
    result: 'Dit resultat',
  };
  const MIX = [
    { key: 'home', label: 'Hjemme', hint: 'Egen ladeboks', color: 'bg-primary' },
    { key: 'work', label: 'Arbejde', hint: 'Arbejdsplads', color: 'bg-[#006a61] dark:bg-[#6bd8cb]' },
    { key: 'public_ac', label: 'Offentlig AC', hint: 'Gadeladere', color: 'bg-info' },
    { key: 'dc', label: 'Hurtigladning', hint: 'DC på langtur', color: 'bg-warning' },
  ] as const;
  const ans = (x: unknown) => (typeof x === 'number' ? x : null);
  const FUELS: { value: 'petrol' | 'diesel' | 'hybrid' | 'ev'; label: string }[] = [
    { value: 'petrol', label: 'Benzin' },
    { value: 'diesel', label: 'Diesel' },
    { value: 'hybrid', label: 'Hybrid' },
    { value: 'ev', label: 'Elbil' },
  ];
  const IMPORTANCE = [
    { value: 'requirement', label: 'Krav' },
    { value: 'preference', label: 'Præference' },
    { value: 'none', label: 'Uden betydning' },
  ];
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
    toTop();
  }
  function back() {
    step = visible[Math.max(pos - 1, 0)];
    toTop();
  }
  function toTop() {
    window.scrollTo(0, 0);
    queueMicrotask(() => document.getElementById('step-title')?.focus({ preventScroll: true }));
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
  <article class={cn('rounded-lg bg-card p-6 text-base max-sm:p-4', primary ? 'border-2 border-primary' : 'border')}>
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0">
        <Badge variant={primary ? 'default' : 'teal'} class="h-auto min-h-6 py-0.5 whitespace-normal">{c.role ?? 'Alternativ'}</Badge>
        <h3 class="mt-2 mb-1 text-2xl leading-8 font-bold"><a href="/variant/{c.variant_id}" class="text-foreground no-underline hover:underline">{c.name}</a></h3>
        <p class="m-0">Pris: <strong class="tabular-nums">{dkk(c.price)}</strong>{#if c.cost} · Ca. <strong class="tabular-nums">{dkk(c.cost.monthly)}/md.</strong> · ca. {dkk(c.cost.total)} i alt over {p.horizon_months} mdr. (skøn){/if}</p>
      </div>
      <CompareToggle id={c.variant_id} primary={primary} />
    </div>
    <div class="mt-4 grid gap-x-8 gap-y-2 border-t pt-4 md:grid-cols-2">
      <div>
        <h4 class="mt-0">Vigtigste grunde</h4>
        <ul class="text-sm text-muted-foreground">{#each c.reasons as r}<li>{r}</li>{/each}</ul>
      </div>
      <div>
        <h4 class="mt-0">Kompromiser og tjek på prøveturen</h4>
        <ul class="text-sm text-muted-foreground">{#each c.compromises as r}<li>{r}</li>{/each}{#each c.checks as r}<li>{r}</li>{/each}</ul>
      </div>
    </div>
    <Explain label="Antagelser og beregningsgrundlag (skøn over {p.horizon_months} mdr.)" large class="mt-2 rounded-md border px-4">
      <h4 class="mt-2">Antagelser</h4>
      <ul class="text-sm">
        <li>Forbrug vægtet efter {pct(p.highway_share)} % motorvej og {pct(p.winter_share)} % vinter. {c.cost_notes.join(' ')}</li>
        <li>Restværdi {p.assumptions.residual_pct_ev} % af anskaffelsen; energipriser og øvrige poster er dine redigerbare skøn.</li>
        {#if c.total_prefs}<li>{c.assessed} af {c.total_prefs} valgte præferencer kunne vurderes med dokumenteret data.</li>{/if}
      </ul>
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
  </article>
{/snippet}

{#snippet num(id: string, label: string, get: () => number | null | undefined, put: (v: number | null) => void, opts: { hint?: string; min?: number; max?: number; step?: number } = {})}
  <FormField {id} {label} hint={opts.hint}>
    <NumberInput {id} min={opts.min ?? 0} max={opts.max} step={opts.step} bind:value={() => get() ?? null, put} />
  </FormField>
{/snippet}

<div class="mx-auto max-w-4xl">
{#if app.storage !== 'ok'}<Notice role="alert" class="mb-4">Lokal lagring er {app.storage === 'full' ? 'fuld' : 'blokeret'} – din profil gemmes ikke.</Notice>{/if}
<div class="mb-2 flex items-center justify-between gap-3 text-sm">
  <p class="eyebrow m-0" id="status">Find min bil · Trin {pos + 1} af {visible.length}</p>
  <span class="font-mono text-xs font-semibold text-primary">{Math.round(((pos + 1) / visible.length) * 100)} %</span>
</div>
<Progress value={pos + 1} min={0} max={visible.length} aria-label="Fremdrift" format={(v: number) => `Trin ${v} af ${visible.length}`} />
<div class="mt-6 mb-4 flex flex-wrap items-start justify-between gap-4">
  <h1 id="step-title" tabindex="-1" class="m-0 outline-none">{STEP_TITLES[step]}</h1>
  {#if step === 'result'}<Button variant="destructive" onclick={restart}>Start forfra og slet profil</Button>{/if}
</div>

<div class={cn(step !== 'result' && 'rounded-lg border bg-card p-6 max-sm:p-4')}>
{#if step === 'today'}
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
          <Select id="fuel" bind:value={car.fuel} items={FUELS} />
        </FormField>
        <div class="grid gap-x-6 sm:grid-cols-2">
          <FormField id="car-sale" label="Salgsværdi i dag (kr.)" hint="Historisk købspris og afdrag indgår ikke."><NumberInput id="car-sale" min={0} bind:value={car.sale_value_today} /></FormField>
          <FormField id="car-resid" label="Forventet restværdi ved skiftet horisont (kr.)"><NumberInput id="car-resid" min={0} bind:value={car.residual_at_horizon} /></FormField>
          <FormField id="car-cons" label="Forbrug ({car.fuel === 'ev' ? 'kWh' : 'l'}/100 km)"><NumberInput id="car-cons" step={0.1} min={0} bind:value={car.consumption} /></FormField>
          <FormField id="car-tax" label="Afgift pr. år (kr.)"><NumberInput id="car-tax" min={0} bind:value={car.tax_per_year} /></FormField>
          <FormField id="car-ins" label="Forsikring pr. år (kr.)"><NumberInput id="car-ins" min={0} bind:value={car.insurance_per_year} /></FormField>
          <FormField id="car-serv" label="Service og reparation pr. år (kr.)"><NumberInput id="car-serv" min={0} bind:value={car.service_per_year} /></FormField>
          <FormField id="car-tires" label="Dæk pr. år (kr.)"><NumberInput id="car-tires" min={0} bind:value={car.tires_per_year} /></FormField>
          <FormField id="car-fin" label="Resterende renter og gebyrer (kr.)"><NumberInput id="car-fin" min={0} bind:value={car.remaining_financing_cost} /></FormField>
        </div>
      </fieldset>
    {/if}
  {/if}
{:else if step === 'expected'}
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
      <FormField id="exp-km" label="Km pr. år"><NumberInput id="exp-km" min={0} bind:value={p.expected_usage.km_per_year} /></FormField>
    {:else}
      <FormField id="exp-week" label="Typisk uge (km)"><NumberInput id="exp-week" min={0} bind:value={p.expected_usage.km_per_week} /></FormField>
      <FormField id="exp-trips" label="Ekstra lange ture pr. år" hint="Tælles oven i ugerne (48 uger regnet), så de ikke tælles to gange."><NumberInput id="exp-trips" min={0} bind:value={p.expected_usage.extra_trips_per_year} /></FormField>
      <FormField id="exp-tripkm" label="Km pr. ekstra tur (tur-retur)"><NumberInput id="exp-tripkm" min={0} bind:value={p.expected_usage.extra_trip_km} /></FormField>
      <p>Beregnet: <strong>{annualKm({ km_per_week: p.expected_usage.km_per_week ?? 0, extra_trips_per_year: p.expected_usage.extra_trips_per_year ?? 0, extra_trip_km: p.expected_usage.extra_trip_km ?? 0 }).toLocaleString('da-DK')} km/år</strong></p>
    {/if}
  {/if}
  <FormField id="exp-longest" label="Længste almindelige tur (km)"><NumberInput id="exp-longest" min={0} bind:value={p.expected_usage.longest_trip_km} /></FormField>
  <div class="my-5 max-w-md space-y-3">
    <p class="m-0 text-sm font-medium" id="hw-label">Andel motorvej: {pct(p.highway_share)} %</p>
    <Slider bind:value={p.highway_share} min={0} max={1} step={0.05} thumbLabel="Andel motorvej" format={{ style: 'percent' }} />
  </div>
  <div class="my-5 max-w-md space-y-3">
    <p class="m-0 text-sm font-medium">Andel vinterkørsel: {pct(p.winter_share)} %</p>
    <Slider bind:value={p.winter_share} min={0} max={1} step={0.05} thumbLabel="Andel vinterkørsel" format={{ style: 'percent' }} />
  </div>
  <FormField id="horizon" label="Ejertid (måneder)">
    <Select id="horizon" value={String(p.horizon_months)} onValueChange={(v) => (p.horizon_months = Number(v))} items={[24, 36, 48, 60, 72].map((m) => ({ value: String(m), label: `${m} måneder` }))} />
  </FormField>
{:else if step === 'budget'}
  {@render num('max-price', 'Højeste kontantpris (kr.)', () => p.budget.max_price_dkk, (v) => (p.budget.max_price_dkk = v), { hint: 'Tom = ingen grænse / «Ved ikke».' })}
  <FormField id="fin-cost" label="Nettofinansieringsomkostning over ejertiden (kr.)" hint="Renter og gebyrer. 0 ved kontantkøb. Finansieringskampagner medtages kun, hvis du angiver et beløb over 0.">
    <NumberInput id="fin-cost" min={0} bind:value={p.assumptions.financing_net_cost} />
  </FormField>
{:else if step === 'charging'}
  <p class="mt-0 text-muted-foreground">Fordel din forventede opladning på de fire steder, så vi kan beregne dit energi-skøn. Summen skal være 100 %.</p>
  <div class="my-4 flex h-3 overflow-hidden rounded-full bg-muted" aria-hidden="true">
    {#each MIX as m}<div class={m.color} style="width: {Math.max(0, Math.min(100, p.charging_mix[m.key] ?? 0))}%"></div>{/each}
  </div>
  <p role={mixOk ? 'status' : 'alert'} class={cn('my-4 flex items-center justify-between gap-3 rounded-md px-3 py-2 text-sm font-semibold', mixOk ? 'bg-success-bg text-success-foreground' : 'bg-destructive-container text-destructive')}>
    <span class="inline-flex items-center gap-2">{#if mixOk}<CircleCheck class="size-4" aria-hidden="true" />{:else}<CircleX class="size-4" aria-hidden="true" />{/if} Sum: {mixSum} %</span>
    <span class="font-normal">{mixOk ? 'Klar til næste trin' : `Mangler ${100 - mixSum} %`}</span>
  </p>
  <ul class="m-0 grid list-none gap-3 p-0">
    {#each MIX as m}
      <li class="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
        <span class="flex items-center gap-3">
          <span class={cn('size-3 shrink-0 rounded-full', m.color)} aria-hidden="true"></span>
          <span><span class="block font-semibold" id="mix-{m.key}-label">{m.label}</span><span class="block text-sm text-muted-foreground">{m.hint}</span></span>
        </span>
        <span class="flex items-center gap-2">
          <NumberInput id="mix-{m.key}" steppers step={5} min={0} max={100} aria-label="{m.label} (%)" bind:value={() => p.charging_mix[m.key], (v) => (p.charging_mix[m.key] = v ?? 0)} />
          <span class="font-mono text-sm" aria-hidden="true">%</span>
        </span>
      </li>
    {/each}
  </ul>
  <Explain label="Priser pr. kWh (skøn – ret til dine egne)" open class="my-4">
    <div class="grid gap-x-4 sm:grid-cols-2 lg:grid-cols-4">
      <FormField id="kwh-home" label="Hjemme"><NumberInput id="kwh-home" step={0.01} bind:value={p.assumptions.price_kwh.home} /></FormField>
      <FormField id="kwh-work" label="Arbejde"><NumberInput id="kwh-work" step={0.01} bind:value={p.assumptions.price_kwh.work} /></FormField>
      <FormField id="kwh-ac" label="Offentlig AC"><NumberInput id="kwh-ac" step={0.01} bind:value={p.assumptions.price_kwh.public_ac} /></FormField>
      <FormField id="kwh-dc" label="Hurtigladning"><NumberInput id="kwh-dc" step={0.01} bind:value={p.assumptions.price_kwh.dc} /></FormField>
    </div>
  </Explain>
  <FormField id="install" label="Installation af ladeboks (kr., vises særskilt)"><NumberInput id="install" min={0} bind:value={p.assumptions.installation_dkk} /></FormField>
  <FormField id="subscr" label="Ladeabonnement (kr./md., vises særskilt)"><NumberInput id="subscr" min={0} bind:value={p.assumptions.subscription_per_month} /></FormField>
{:else if step === 'family'}
  <p class="text-muted-foreground">Tom = «Ved ikke». Ukendt bekræfter aldrig et krav.</p>
  <FormField id="seats" label="Antal sæder du skal bruge"><NumberInput id="seats" min={1} max={9} bind:value={() => ans(p.answers.seats), (v) => (p.answers.seats = v)} /></FormField>
  <FormField id="isofix" label="ISOFIX-pladser (børnesæder)"><NumberInput id="isofix" min={0} max={4} bind:value={() => ans(p.answers.isofix), (v) => (p.answers.isofix = v)} /></FormField>
  <FormField id="trunk" label="Bagagerum mindst (liter)" hint="Fx 400 l til klapvogn, 500 l til hundebur."><NumberInput id="trunk" min={0} bind:value={() => ans(p.answers.trunk_l), (v) => (p.answers.trunk_l = v)} /></FormField>
  <CheckField id="rear" label="Høje bagsædepassagerer (benplads er en præference)" checked={p.answers.imp_rear_space === 'preference'} onCheckedChange={(c) => (p.answers.imp_rear_space = c ? 'preference' : 'none')} />
{:else if step === 'parking'}
  <FormField id="pw" label="Største bredde du kan parkere (mm, uden spejle)"><NumberInput id="pw" min={0} bind:value={() => ans(p.answers.parking_width_mm), (v) => (p.answers.parking_width_mm = v)} /></FormField>
  <FormField id="pl" label="Største længde (mm)" hint="Garage/carport. Tom = «Ved ikke»."><NumberInput id="pl" min={0} bind:value={() => ans(p.answers.max_length_mm), (v) => (p.answers.max_length_mm = v)} /></FormField>
  <FormField id="ph" label="Største højde (mm)" hint="Fx p-hus eller garageport."><NumberInput id="ph" min={0} bind:value={() => ans(p.answers.max_height_mm), (v) => (p.answers.max_height_mm = v)} /></FormField>
  <FormField id="tow" label="Træk: vægt på anhænger/campingvogn (kg, med bremser)" hint="0 eller tom = intet træk."><NumberInput id="tow" min={0} bind:value={() => ans(p.answers.tow_kg), (v) => (p.answers.tow_kg = v)} /></FormField>
  <CheckField id="nostop" label="Min længste tur ({p.expected_usage.longest_trip_km ?? '?'} km) skal kunne køres uden ladestop om vinteren" checked={p.answers.no_stop_trip === true} onCheckedChange={(c) => (p.answers.no_stop_trip = c)} />
{:else if step === 'priorities'}
  <p class="mt-0 text-muted-foreground">Vælg for hvert ønske, om det er et krav, en præference eller uden betydning. Et krav frasorterer biler; en præference påvirker kun rækkefølgen.</p>
  <ul class="m-0 list-none divide-y rounded-md border p-0">
    {#each WISH_DEFS.filter((d) => ['fast_charge', 'winter_range', 'ncap', 'rear_space', 'efficiency', 'small_turning'].includes(d.key)) as d (d.key)}
      <li class="flex flex-wrap items-center justify-between gap-3 p-3">
        <span class="font-semibold" id="imp-{d.key}-label">{d.label_da}</span>
        <SegmentedControl aria-labelledby="imp-{d.key}-label" value={imp(d.key, d.defaultImportance)} onValueChange={(v) => (p.answers[`imp_${d.key}`] = v)} items={IMPORTANCE} />
      </li>
    {/each}
  </ul>
  {#if p.charging_mix.home < 50}<p class="text-sm">Du lader mest uden for hjemmet – hurtig hurtigopladning er forvalgt som præference.</p>{/if}
{:else if rec}
  <p class="mt-0 text-sm text-muted-foreground">Katalogversion {rec.catalog_version} · Samme input og katalog giver altid samme resultat. Ingen betalte placeringer.</p>
  <div class="my-6 grid gap-4 md:grid-cols-2">
    <section class="rounded-lg border bg-surface-low p-4">
      <h2 class="m-0 text-base font-semibold">Dine krav</h2>
      {#if rec.hard.length}<ul class="mb-0 text-sm">{#each rec.hard as h}<li>{h.label_da}</li>{/each}</ul>{:else}<p class="mb-0 text-sm text-muted-foreground">Ingen</p>{/if}
    </section>
    <section class="rounded-lg border bg-surface-low p-4">
      <h2 class="m-0 text-base font-semibold">Præferencer og dækning</h2>
      {#if rec.prefs.length}<ul class="text-sm">{#each rec.prefs as h}<li>{h.label_da}</li>{/each}</ul>{:else}<p class="text-sm text-muted-foreground">Ingen</p>{/if}
      {#if rec.coverage.total}<p class="mb-0 text-sm">Vurderbare præferencer: <strong>{rec.coverage.assessed} af {rec.coverage.total}</strong></p>{/if}
    </section>
  </div>
  {#if p.relaxed.length}<p class="flex flex-wrap items-center gap-2 text-sm">Godkendte lempelser: {p.relaxed.join(', ')} <Button variant="outline" size="sm" onclick={() => (p.relaxed = [])}>Fortryd lempelser</Button></p>{/if}
  {#if rec.coverage.may_change_ranking}<Notice class="mb-6">Manglende oplysninger kan ændre rangeringen.</Notice>{/if}
  {#if rec.primary}
    <p class="m-0 mb-4 flex flex-wrap items-center gap-3">
      <Button href="/explore?profil=krav" variant="outline">Se alle {rec.eligible.length} biler, der opfylder dine krav</Button>
      {#if rec.undocumented_only.length}<a href="/explore?profil=mulig" class="text-sm font-semibold">… og {rec.undocumented_only.length} hvor data mangler</a>{/if}
    </p>
    {@render candidate(rec.primary, true)}
    {#if rec.alternatives.length}
      <h2>Reelle alternativer</h2>
      <div class="grid gap-4">{#each rec.alternatives as c (c.variant_id)}{@render candidate(c, false)}{/each}</div>
    {/if}
  {:else}
    <div class="rounded-lg border bg-card p-6 max-sm:p-4" role="status">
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
  <section aria-labelledby="share-profile" class="mt-8 rounded-lg border bg-card p-6 max-sm:p-4">
    <h2 id="share-profile" class="mt-0 text-xl">Del eller indlæs profil</h2>
    <ShareProfile />
  </section>
{/if}
{#if step !== 'result'}
  <div class="mt-6 flex flex-wrap items-center gap-3 border-t pt-4">
    {#if pos > 0}<Button variant="outline" onclick={back}><ArrowLeft aria-hidden="true" /> Tilbage</Button>{/if}
    {#if ['family', 'parking', 'priorities'].includes(step)}<Button variant="ghost" class="ml-auto" onclick={next}>Spring over</Button>{/if}
    <Button class={cn(!['family', 'parking', 'priorities'].includes(step) && 'ml-auto')} onclick={next} disabled={step === 'charging' && !mixOk}>{step === 'priorities' ? 'Se resultat' : 'Næste'} <ArrowRight aria-hidden="true" /></Button>
  </div>
{:else}
  <div class="mt-8"><Button variant="outline" onclick={back}><ArrowLeft aria-hidden="true" /> Tilbage til prioriteter</Button></div>
{/if}
</div>
</div>
