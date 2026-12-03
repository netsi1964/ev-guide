<script lang="ts">
  import { router } from '../lib/router.svelte';
  import { app, catalog, idx, today } from '../lib/state.svelte';
  import { recommend } from '../lib/recommend';
  import { deriveWishes } from '../lib/profile';
  import UserRound from '@lucide/svelte/icons/user-round';
  import { match } from '../lib/match.svelte';
  import * as RadioGroup from '$lib/components/ui/radio-group';
  import { variantName } from '../lib/catalog';
  import { norm } from '../lib/dataPrompt';
  import type { Criterion, Facet } from '../lib/types';
  import X from '@lucide/svelte/icons/x';
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
  import * as Card from '$lib/components/ui/card';
  import { Badge } from '$lib/components/ui/badge';
  import { Button } from '$lib/components/ui/button';
  import { Checkbox } from '$lib/components/ui/checkbox';
  import { Input } from '$lib/components/ui/input';
  import { Label } from '$lib/components/ui/label';
  import { Select } from '$lib/components/ui/select';
  import { NumberInput } from '$lib/components/ui/number-input';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import Notice from '../components/Notice.svelte';
  import CarCard from '../components/CarCard.svelte';
  import Explain from '../components/Explain.svelte';
  import { cn } from '$lib/utils';

  let filtersOpen = $state(false);
  const SORTS = [
    { value: 'price', label: 'Pris, lav til høj' },
    { value: 'price_desc', label: 'Pris, høj til lav' },
    { value: 'winter', label: 'Vinterrækkevidde' },
    { value: 'name', label: 'Navn' },
  ];
  const params = $derived(router.params);
  const q = $derived(params.get('q') ?? '');
  // ?brand=Deepal: kun dette mærke (nøjagtigt match, ikke delstreng som i søgefeltet). Bruges af links fra «Dækning pr. mærke».
  const brandParam = $derived(params.get('brand') ?? '');
  const ALL_BRANDS = '__alle';
  /** Mærker i kataloget med antal modeller, så listen altid svarer til de data, der er i appen. */
  const brandItems = (() => {
    const models = new Map<string, Set<string>>();
    for (const v of catalog.variants) if (v.status === 'active') models.set(v.brand, (models.get(v.brand) ?? new Set()).add(v.model));
    return [
      { value: ALL_BRANDS, label: 'Alle mærker' },
      ...[...models].sort((a, b) => a[0].localeCompare(b[0], 'da')).map(([brand, m]) => ({ value: brand, label: `${brand} (${m.size})` })),
    ];
  })();
  const brandSelected = $derived(brandItems.find((b) => norm(b.value) === norm(brandParam))?.value ?? ALL_BRANDS);

  // Min profil: «krav» = kun biler, der dokumenteret opfylder de hårde krav for den konkrete variant;
  // «model» = værdier for hele modellen tæller også; «mulig» = også biler, hvor data mangler.
  // Profilen selv ligger kun i browseren; et delt link med ?profil=… bruger modtagerens egen profil.
  const PROFILE_MODES = [
    { value: 'krav', label: 'Dokumenteret for varianten', hint: 'Kun værdier for præcis denne variant tæller.' },
    { value: 'model', label: 'Godtag værdier for hele modellen', hint: 'Fx bagagerum oplyst for modellen. Mærkes på kortet.' },
    { value: 'mulig', label: 'Medtag biler, hvor data mangler', hint: 'Også biler, hvor et krav ikke kan afgøres.' },
  ] as const;
  const profileMode = $derived(PROFILE_MODES.find((m) => m.value === params.get('profil'))?.value ?? null);
  const wishes = $derived(deriveWishes($state.snapshot(app.profile) as typeof app.profile));
  const hasProfile = $derived(wishes.hard.length + wishes.prefs.length > 0);
  const rec = $derived(profileMode ? recommend(idx, $state.snapshot(app.profile) as typeof app.profile, today, false, { modelLevel: profileMode !== 'krav' }) : null);
  const fit = $derived(new Map((rec?.eligible ?? []).map((c) => [c.variant_id, c])));
  const undocumented = $derived(new Map((rec?.undocumented_only ?? []).map((b) => [b.variant_id, b])));
  const sort = $derived(params.get('sort') ?? (profileMode ? 'match' : 'price'));
  const sorts = $derived(profileMode ? [{ value: 'match', label: 'Bedst match til mit behov' }, ...SORTS] : SORTS);
  const priceMax = $derived(params.get('price') ? Number(params.get('price')) : null);

  const filterable = catalog.facets.filter((f) => f.filterable);
  const prominent = filterable.filter((f) => f.prominent);
  const advanced = filterable.filter((f) => !f.prominent);
  const groups = [...new Set(advanced.map((f) => f.group))];

  // Bløde filtre: præferencer frem for tekniske krav. Bygger på data, kataloget allerede har.
  const brandInfo = new Map((catalog.brands ?? []).map((b) => [b.brand, b]));
  const FAMILY: Criterion[] = [
    { facet_id: 'seats', op: 'gte', value: 5 },
    { facet_id: 'isofix_count', op: 'gte', value: 2 },
    { facet_id: 'trunk_l', op: 'gte', value: 400 },
  ];
  const SOFT = [
    {
      key: 'soft_cn',
      label: (v: string) => (v === '2' ? 'Ingen kinesiske eller kinesisk-ejede mærker' : 'Ingen kinesiske mærker'),
      test: (id: string, v: string) => {
        const b = brandInfo.get(idx.variant(id)!.brand);
        if (!b) return 'unknown' as const;
        return b.country === 'Kina' || (v === '2' && b.owner_country === 'Kina') ? ('fail' as const) : ('pass' as const);
      },
    },
    { key: 'soft_awd', label: () => 'Firehjulstræk', test: (id: string) => { const d = idx.variant(id)!.drivetrain; return d === 'awd' ? 'pass' as const : d === 'unknown' ? 'unknown' as const : 'fail' as const; } },
    { key: 'soft_official', label: () => 'Kun priser fra importøren', test: (id: string) => (idx.price(id, today)?.official ? 'pass' as const : 'fail' as const) },
    { key: 'soft_orderable', label: () => 'Kan bestilles nu', test: (id: string) => { const s = idx.variant(id)!.order_status; return s === 'orderable' ? 'pass' as const : s === 'unknown' ? 'unknown' as const : 'fail' as const; } },
    {
      key: 'soft_family',
      label: () => 'Familievenlig (5 sæder, 2 ISOFIX, 400 l)',
      test: (id: string) => {
        const v = FAMILY.map((c) => idx.evaluate(id, c, today, { modelLevel: true }).verdict);
        return v.includes('fail') ? 'fail' as const : v.includes('unknown') ? 'unknown' as const : 'pass' as const;
      },
    },
  ];

  function opFor(f: Facet): Criterion['op'] {
    return f.type === 'boolean' ? 'true' : f.direction === 'lower' ? 'lte' : 'gte';
  }

  function paramFor(f: Facet) {
    return 'f_' + f.facet_id;
  }

  /** Aktive filtre fra URL. Enum: komma-separeret (ELLER inden for gruppen). */
  const active = $derived.by(() => {
    const out: { key: string; label: string; test: (id: string) => 'pass' | 'fail' | 'unknown' }[] = [];
    if (profileMode && rec)
      out.push({
        key: 'profil',
        label: `Mine krav (${wishes.hard.length}) · ${profileMode === 'krav' ? 'dokumenteret for varianten' : profileMode === 'model' ? 'inkl. værdier for modellen' : 'inkl. ukendt'}`,
        test: (id) => (fit.has(id) ? 'pass' : undocumented.has(id) ? (profileMode === 'mulig' ? 'pass' : 'unknown') : 'fail'),
      });
    for (const s of SOFT) {
      const v = params.get(s.key);
      if (v) out.push({ key: s.key, label: s.label(v), test: (id) => s.test(id, v) });
    }
    if (priceMax)
      out.push({
        key: 'price',
        label: `Pris højst ${priceMax.toLocaleString('da-DK')} kr.`,
        test: (id) => idx.evaluate(id, { facet_id: 'price_dkk', op: 'lte', value: priceMax }, today).verdict,
      });
    for (const f of filterable) {
      const raw = params.get(paramFor(f));
      if (!raw) continue;
      if (f.type === 'enum') {
        const opts = raw.split(',');
        out.push({
          key: paramFor(f),
          label: `${f.label_da}: ${opts.join(' eller ')}`,
          test: (id) => {
            const r = idx.resolve(id, f.facet_id);
            if (!r) return 'unknown';
            return opts.includes(String(r.value)) ? 'pass' : 'fail';
          },
        });
      } else {
        const op = opFor(f);
        const value = f.type === 'boolean' ? true : Number(raw);
        out.push({
          key: paramFor(f),
          label: f.type === 'boolean' ? f.label_da : `${f.label_da} ${op === 'lte' ? 'højst' : 'mindst'} ${Number(raw).toLocaleString('da-DK')} ${f.unit ?? ''}`,
          test: (id) => idx.evaluate(id, { facet_id: f.facet_id, op, value }, today).verdict,
        });
      }
    }
    return out;
  });

  function run(skip?: string) {
    const needle = q.trim().toLowerCase();
    const pass: string[] = [];
    let unknownOnly = 0;
    // Biler, der kun er udelukket, fordi en filterværdi er ukendt – med hvilke filtre det gælder.
    const unknownFor = new Map<string, string[]>();
    for (const v of catalog.variants) {
      if (v.status !== 'active') continue;
      if (brandParam && norm(v.brand) !== norm(brandParam)) continue;
      if (needle && !variantName(v).toLowerCase().includes(needle)) continue;
      let fails = 0;
      const unknowns: string[] = [];
      for (const a of active) {
        if (a.key === skip) continue;
        const t = a.test(v.variant_id);
        if (t === 'fail') fails++;
        else if (t === 'unknown') unknowns.push(a.label);
      }
      if (fails) continue;
      if (unknowns.length) {
        unknownOnly++;
        unknownFor.set(v.variant_id, unknowns);
        if (showUnknown) pass.push(v.variant_id);
      } else pass.push(v.variant_id);
    }
    return { pass, unknownOnly, unknownFor };
  }

  // ?ukendt=1: vis også biler, der kun er udelukket, fordi en filterværdi er ukendt.
  const showUnknown = $derived(params.get('ukendt') === '1');
  const result = $derived(run());
  const sorted = $derived.by(() => {
    const ids = [...result.pass];
    const price = (id: string) => idx.price(id, today)?.price ?? Infinity;
    const winter = (id: string) => (idx.resolve(id, 'range_winter_km')?.value as number) ?? -1;
    const monthly = (id: string) => fit.get(id)?.cost?.monthly ?? Infinity;
    const score = (id: string) => fit.get(id)?.score ?? -1;
    // Biler med ukendte filterværdier (kun vist med «Vis biler med ukendte værdier») kommer efter dem, der opfylder filtrene.
    const unk = (id: string) => (result.unknownFor.has(id) ? 1 : 0);
    ids.sort((a, b) => unk(a) - unk(b) || order(a, b));
    return ids;
    function order(a: string, b: string) {
      if (sort === 'match') return score(b) - score(a) || monthly(a) - monthly(b) || price(a) - price(b) || a.localeCompare(b);
      if (sort === 'price_desc') return price(b) - price(a) || a.localeCompare(b);
      if (sort === 'winter') return winter(b) - winter(a) || a.localeCompare(b);
      if (sort === 'name') return variantName(idx.variant(a)!).localeCompare(variantName(idx.variant(b)!), 'da');
      return price(a) - price(b) || a.localeCompare(b);
    }
  });
  const suggestion = $derived.by(() => {
    if (result.pass.length || !active.length) return null;
    let best: { key: string; label: string; n: number } | null = null;
    for (const a of active) {
      const n = run(a.key).pass.length;
      if (n > (best?.n ?? 0)) best = { key: a.key, label: a.label, n };
    }
    return best;
  });

  function set(key: string, value: string | null) {
    const p = new URLSearchParams(router.search);
    if (value === null || value === '') p.delete(key);
    else p.set(key, value);
    router.replaceQuery(p);
  }
  function reset() {
    router.replaceQuery(new URLSearchParams());
  }
  function range(f: Facet): { min: number; max: number; empty: boolean } {
    const vals = catalog.observations.filter((o) => o.facet_id === f.facet_id && typeof o.value === 'number' && o.applicability !== 'model_level' && o.applicability !== 'unknown').map((o) => o.value as number);
    if (!vals.length) return { min: 0, max: 0, empty: true };
    return { min: Math.min(...vals), max: Math.max(...vals), empty: false };
  }
  function enumValues(f: Facet): string[] {
    return [...new Set(catalog.observations.filter((o) => o.facet_id === f.facet_id && o.value !== null).map((o) => String(o.value)))].sort();
  }
  /** Kort forklaring på kortet, når profilen bruges. */
  function matchNote(id: string): string {
    const unk = showUnknown ? result.unknownFor.get(id) : undefined;
    const base = profileNote(id);
    return unk ? `Ukendt værdi for filteret: ${unk.join('; ')}${base ? `\n${base}` : ''}` : base;
  }
  function profileNote(id: string): string {
    if (!profileMode) return '';
    const c = fit.get(id);
    if (c) {
      const base = c.total_prefs ? `Match: ${Math.round(c.score * 100)} % · ${c.assessed} af ${c.total_prefs} ønsker kan vurderes${c.cost ? ` · ca. ${Math.round(c.cost.monthly).toLocaleString('da-DK')} kr./md.` : ''}` : 'Opfylder dine krav';
      return c.model_level_only?.length ? `${base}\nKun bekræftet for modellen: ${c.model_level_only.map((w) => w.label_da).join('; ')}` : base;
    }
    const u = undocumented.get(id);
    return u ? `Ukendt: ${u.undocumented.map((w) => w.label_da).join('; ')}` : '';
  }

  let copied = $state(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      /* manuel kopiering fra adresselinjen */
    }
  }
</script>

{#snippet control(f: Facet)}
  {@const pid = paramFor(f)}
  <div class="grid gap-1.5">
    {#if f.type === 'boolean'}
      <div class="flex min-h-11 items-center gap-3">
        <Checkbox id={pid} checked={params.get(pid) === '1'} onCheckedChange={(c) => set(pid, c ? '1' : null)} />
        <Label for={pid}>{f.label_da}</Label>
      </div>
    {:else if f.type === 'enum'}
      {@const cur = (params.get(pid) ?? '').split(',').filter(Boolean)}
      <fieldset class="m-0 border-0 p-0">
        <legend class="mb-1 text-sm font-semibold">{f.label_da}</legend>
        <div class="flex flex-wrap gap-x-4 gap-y-1">
          {#each enumValues(f) as val}
            {@const vid = `${pid}-${val}`}
            <div class="flex min-h-11 items-center gap-3">
              <Checkbox id={vid} checked={cur.includes(val)} onCheckedChange={(c) => set(pid, (c ? [...cur, val] : cur.filter((x) => x !== val)).join(',') || null)} />
              <Label for={vid} class="font-normal">{val}</Label>
            </div>
          {/each}
        </div>
      </fieldset>
    {:else}
      {@const r = range(f)}
      <Label for={pid} class="block leading-5 font-semibold">{f.label_da} <span class="font-normal text-muted-foreground">({f.direction === 'lower' ? 'højst' : 'mindst'}, {f.unit})</span></Label>
      <NumberInput id={pid} disabled={r.empty && !params.get(pid)} min={r.min} max={r.max} step={0.1} value={params.get(pid) ? Number(params.get(pid)) : null} placeholder={r.empty ? 'Ingen data endnu' : `${r.min}–${r.max}`} onValueChange={(v) => set(pid, v == null ? null : String(v))} />
    {/if}
    <Explain label="Hvad betyder det?" small>
      <p class="text-sm text-muted-foreground"><strong class="text-foreground">Definition:</strong> {f.definition_da}<br /><strong class="text-foreground">I praksis:</strong> {f.practical_da}<br /><strong class="text-foreground">Sammenlignelighed:</strong> {f.comparability_rules}</p>
    </Explain>
  </div>
{/snippet}

<h1 class="lg:sr-only">Udforsk biler</h1>
<Button variant="outline" class="mb-4 w-full justify-between lg:hidden" aria-expanded={filtersOpen} aria-controls="filters" onclick={() => (filtersOpen = !filtersOpen)}>
  <span class="inline-flex items-center gap-2"><SlidersHorizontal aria-hidden="true" /> Filtre {active.length ? `(${active.length})` : ''} · {sorted.length} resultater</span>
  <ChevronDown class={cn('transition-transform', filtersOpen && 'rotate-180')} aria-hidden="true" />
</Button>
<div class="grid items-start gap-8 lg:grid-cols-12">
  <aside aria-label="Filtre" class={cn('rounded-lg border bg-card p-6 max-sm:p-4 lg:sticky lg:top-24 lg:col-span-4 lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:overscroll-contain', !filtersOpen && 'hidden')}>
    <form class="grid gap-4" id="filters" onsubmit={(e) => e.preventDefault()}>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="m-0 text-xl leading-7 font-semibold">Filtre</h2>
        <div class="flex items-center gap-1">
          <Button variant="link" size="sm" onclick={reset}>Nulstil filtre</Button>
          <Button variant="outline" size="sm" onclick={copy}>{copied ? 'Link kopieret' : 'Kopiér link'}</Button>
        </div>
      </div>
      <section aria-labelledby="mine" class="grid gap-3 rounded-md border bg-surface-low p-4">
        <h3 id="mine" class="m-0 flex items-center gap-2 text-base font-semibold"><UserRound class="size-4" aria-hidden="true" /> Mit behov</h3>
        {#if hasProfile}
          <div class="flex min-h-11 items-center gap-3">
            <Checkbox id="profil" checked={!!profileMode} onCheckedChange={(c) => set('profil', c ? 'krav' : null)} />
            <Label for="profil">Vis kun biler, der opfylder mine krav</Label>
          </div>
          {#if profileMode}
            <RadioGroup.Root value={profileMode} onValueChange={(v: string | null) => v && set('profil', v)} aria-label="Hvor sikkert skal kravene være dokumenteret?" class="gap-1 pl-8">
              {#each PROFILE_MODES as m}
                <div class="flex items-start gap-3 py-1">
                  <RadioGroup.Item value={m.value} id="profil-{m.value}" class="mt-0.5" />
                  <Label for="profil-{m.value}" class="block leading-5 font-normal">{m.label}<span class="block text-xs text-muted-foreground">{m.hint}</span></Label>
                </div>
              {/each}
            </RadioGroup.Root>
          {/if}
          {#if wishes.hard.length}
            <ul class="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label="Mine krav">{#each wishes.hard as h}<li><Badge variant="outline">{h.label_da}</Badge></li>{/each}</ul>
          {:else}
            <p class="m-0 text-sm text-muted-foreground">Du har ingen hårde krav – kun ønsker. Sortér efter «Bedst match» for at bruge dem.</p>
          {/if}
          <a href="/find" class="text-sm font-semibold">Ret mit behov</a>
        {:else}
          <p class="m-0 text-sm text-muted-foreground">Beskriv dit behov (kørsel, opladning, plads og budget), så kan du filtrere og sortere efter det.</p>
          <Button href="/find" variant="outline" size="sm" class="justify-self-start">Find min bil</Button>
        {/if}
      </section>
      <fieldset class="m-0 grid gap-1 border-0 p-0">
        <legend class="mb-1 text-sm font-semibold">Præferencer</legend>
        <div class="flex min-h-11 items-center gap-3">
          <Checkbox id="soft_cn" checked={!!params.get('soft_cn')} onCheckedChange={(c) => set('soft_cn', c ? '1' : null)} />
          <Label for="soft_cn" class="font-normal">Ingen kinesiske mærker</Label>
        </div>
        {#if params.get('soft_cn')}
          <div class="flex min-h-11 items-center gap-3 pl-8">
            <Checkbox id="soft_cn2" checked={params.get('soft_cn') === '2'} onCheckedChange={(c) => set('soft_cn', c ? '2' : '1')} />
            <Label for="soft_cn2" class="block leading-5 font-normal">Heller ikke kinesisk-ejede <span class="block text-xs text-muted-foreground">Fx Volvo, Polestar, Lotus og MG</span></Label>
          </div>
        {/if}
        {#each SOFT.slice(1) as s}
          <div class="flex min-h-11 items-center gap-3">
            <Checkbox id={s.key} checked={!!params.get(s.key)} onCheckedChange={(c) => set(s.key, c ? '1' : null)} />
            <Label for={s.key} class="font-normal">{s.label('1')}</Label>
          </div>
        {/each}
      </fieldset>
      <div class="grid gap-1.5">
        <Label for="brand" class="font-semibold">Mærke</Label>
        <Select id="brand" value={brandSelected} onValueChange={(v) => set('brand', v === ALL_BRANDS ? null : v)} items={brandItems} />
      </div>
      <div class="grid gap-1.5">
        <Label for="q" class="font-semibold">Søg mærke eller model</Label>
        <Input id="q" type="search" placeholder="Fx Ioniq 5, Škoda" value={q} onValueChange={(v) => set('q', v)} />
      </div>
      <div class="grid gap-1.5">
        <Label for="price" class="font-semibold">Maks. pris (kr.)</Label>
        <NumberInput id="price" min={0} largeStep={10000} value={priceMax ?? null} onValueChange={(v) => set('price', v == null ? null : String(v))} />
      </div>
      <div class="grid gap-4 border-t pt-4">
        {#each prominent as f}{@render control(f)}{/each}
      </div>
      <div class="border-t pt-2">
        <Explain label="Avancerede filtre ({advanced.length} egenskaber)" large>
          <div class="grid gap-4 pt-2">
            {#each groups as g}
              <h3 class="eyebrow m-0 mt-2 uppercase">{g}</h3>
              {#each advanced.filter((f) => f.group === g) as f}{@render control(f)}{/each}
            {/each}
          </div>
        </Explain>
      </div>
      <p class="m-0 text-sm text-muted-foreground">Filtre i forskellige grupper kombineres med OG; flere valg i samme gruppe med ELLER. Linket indeholder kun offentlige filtre.</p>
    </form>
  </aside>

  <section aria-labelledby="res" class="grid gap-4 lg:col-span-8">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 id="res" class="m-0 tabular-nums" aria-live="polite">{sorted.length} resultater</h2>
      <div class="flex items-center gap-3">
        <Label for="sort" class="font-semibold">Sortér</Label>
        <Select id="sort" value={sort} onValueChange={(v) => set('sort', v)} class="min-w-52" items={sorts} />
      </div>
    </div>
    {#if !profileMode && match.wishes.hard.length}
      <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-surface-low p-4">
        <p class="m-0 text-sm"><strong>{match.count} biler</strong> opfylder dine {match.wishes.hard.length} krav fra Find min bil.</p>
        <Button onclick={() => { set('sort', 'match'); set('profil', 'model'); }}>Vis kun de biler, der matcher mig</Button>
      </div>
    {/if}
    {#if active.length}
      <ul class="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Aktive filtre">
        {#each active as a}
          <li>
            <Badge variant="secondary" class="h-8 gap-1 pr-1 pl-3">
              {a.label}
              <Button variant="ghost" size="icon-xs" class="rounded-full text-current" aria-label="Fjern filter {a.label}" onclick={() => set(a.key, null)}><X /></Button>
            </Badge>
          </li>
        {/each}
      </ul>
    {/if}
    {#if result.unknownOnly}
      <Notice tone="info" role="status">
        <p class="m-0">
          {result.unknownOnly} {result.unknownOnly === 1 ? 'bil' : 'biler'}
          {showUnknown ? 'vises, selv om en filterværdi er ukendt. De er mærket «Ukendt værdi for filteret».' : 'udelukkes alene, fordi en filterværdi er ukendt (ikke fordi de fejler filteret).'}
        </p>
        <div class="mt-2 flex min-h-11 items-center gap-3">
          <Checkbox id="ukendt" checked={showUnknown} onCheckedChange={(c) => set('ukendt', c ? '1' : null)} />
          <Label for="ukendt" class="font-normal">Vis biler med ukendte værdier</Label>
        </div>
      </Notice>
    {/if}
    {#if sorted.length}
      <div class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-6 max-sm:gap-4">{#each sorted as id (id)}<CarCard {id} note={matchNote(id)} />{/each}</div>
    {:else}
      <Card.Root role="status" class="text-base">
        <Card.Content>
          <p><strong>Ingen biler matcher.</strong></p>
          {#if suggestion}
            <p>Hvis du fjerner «{suggestion.label}», får du {suggestion.n} resultat(er). Bilerne opfylder så ikke længere dette filter.</p>
            <Button variant="outline" onclick={() => set(suggestion.key, null)}>Fjern «{suggestion.label}»</Button>
          {/if}
        </Card.Content>
      </Card.Root>
    {/if}
  </section>
</div>
