// Henter Euro NCAP-stjerner og skriver dem som observationer i data/families/euroncap.json.
//   npx tsx scripts/import-euroncap.ts
// Filen indeholder kun observationer (ingen varianter/tilbud), så importørerne kan overskrive deres
// familiefiler uden at miste Euro NCAP-data. Kør scriptet igen, når der er kommet nye varianter.
//
// Regler:
// - Kun en vurdering af den nuværende generation: MODELS angiver Euro NCAP-modellen og det tidligste testår,
//   der dækker den generation, der sælges i dag (redaktionelt valg; tjek ved nye generationer).
// - Euro NCAP-vurderinger udløber efter 6 år; ældre vurderinger springes over.
// - Stjernerne er for bilen uden ekstraudstyr. Findes en vurdering med sikkerhedspakke, står den i context.
// - applicability: "equivalent", når Euro NCAP selv skriver, at vurderingen gælder alle biler af modellen;
//   ellers "model_level" (fx når den kun gælder fra et bestemt stelnummer), så den aldrig bekræfter et krav.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { modelKey } from '../src/lib/catalog';

const root = join(import.meta.dirname, '..');
const UA = 'Mozilla/5.0 (compatible; ev-guide-catalog/0.1)';
const API = 'https://www.euroncap.com/api/CarListRoute';
const SOURCE_ID = 'src-euroncap';
const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
const thisYear = new Date().getFullYear();

/** model_key i kataloget → [Euro NCAP-mærke, Euro NCAP-model, tidligste testår for nuværende generation, evt. tvungen modelniveau-note]. */
const MODELS: Record<string, [string, string, number, string?]> = {
  'cupra-born': ['CUPRA', 'Born', 2025],
  'cupra-raval': ['CUPRA', 'Raval', 2026],
  'cupra-tavascan': ['CUPRA', 'Tavascan', 2024],
  'citroen-e-c5-aircross': ['Citroën', 'C5 Aircross', 2025],
  'dacia-spring': ['Dacia', 'Spring', 2021, 'Testet før faceliftet i 2024; Euro NCAP har ikke testet den nuværende udgave'],
  'ford-capri': ['Ford', 'Capri', 2024],
  'ford-explorer': ['Ford', 'Explorer', 2024],
  'ford-mustang-mach-e': ['Ford', 'Mustang Mach-E', 2021],
  'hyundai-inster': ['Hyundai', 'INSTER', 2025],
  'hyundai-ioniq-5': ['Hyundai', 'IONIQ 5', 2021],
  'hyundai-ioniq-5-n': ['Hyundai', 'IONIQ 5', 2021, 'Testet som almindelig IONIQ 5; N-versionen er ikke testet særskilt'],
  'hyundai-ioniq-6': ['Hyundai', 'IONIQ 6', 2022],
  'hyundai-ioniq-9': ['Hyundai', 'IONIQ 9', 2025],
  'hyundai-kona-electric': ['Hyundai', 'KONA', 2023],
  'kia-ev2': ['Kia', 'EV2', 2026],
  'kia-ev3': ['Kia', 'EV3', 2025],
  'kia-ev4': ['Kia', 'EV4', 2025],
  'kia-ev5': ['Kia', 'EV5', 2025],
  'kia-ev6': ['Kia', 'EV6', 2022],
  'kia-ev9': ['Kia', 'EV9', 2023],
  'kia-niro-ev': ['Kia', 'Niro', 2022],
  'kia-pv5-passenger': ['Kia', 'PV5 Passenger', 2025],
  'leapmotor-b05': ['Leapmotor', 'B05', 2026],
  'leapmotor-b10': ['Leapmotor', 'B10', 2025],
  'leapmotor-c10': ['Leapmotor', 'C10', 2024],
  'mg-mg4-ev': ['MG', '4 Electric', 2022, 'Testet i 2022; MG4 er siden opdateret (modelår 2026)'],
  'mg-mg4-ev-urban': ['MG', 'MG4 EV Urban', 2025],
  'mg-mgs5-ev': ['MG', 'MGS5 EV', 2025],
  'mg-mgs6-ev': ['MG', 'MGS6 EV', 2025],
  'nissan-ariya': ['Nissan', 'Ariya', 2022],
  'nissan-leaf': ['Nissan', 'Leaf', 2026],
  'nissan-micra': ['Nissan', 'Micra', 2024],
  'renault-4-e-tech': ['Renault', '4', 2024],
  'renault-5-e-tech': ['Renault', '5', 2024],
  'renault-megane-e-tech': ['Renault', 'Megane E-Tech', 2022],
  'renault-scenic-e-tech': ['Renault', 'Scenic E-Tech', 2022],
  'skoda-elroq': ['Škoda', 'Elroq', 2025],
  'skoda-enyaq': ['Škoda', 'Enyaq', 2025],
  'skoda-enyaq-coupe': ['Škoda', 'Enyaq', 2025, 'Testet som Enyaq; Coupé er ikke testet særskilt'],
  'skoda-peaq': ['Škoda', 'Peaq', 2026],
  'bmw-i3': ['BMW', '3 Series', 2026, 'Testet som 3-serie; i3 er den elektriske udgave'],
  'bmw-i7': ['BMW', '7 Series', 2023, 'Testet som 7-serie; i7 er den elektriske udgave'],
  'bmw-ix': ['BMW', 'iX', 2021],
  'bmw-ix1': ['BMW', 'X1', 2022, 'Testet som X1; iX1 er den elektriske udgave'],
  'bmw-ix2': ['BMW', 'X2', 2024, 'Testet som X2; iX2 er den elektriske udgave'],
  'bmw-ix3': ['BMW', 'iX3', 2025],
  'bmw-ix4': ['BMW', 'iX4', 2026],
  'bmw-i5': ['BMW', '5 Series', 2023, 'Testet som 5-serie; i5 er den elektriske udgave'],
  'bmw-i5-touring': ['BMW', '5 Series', 2023, 'Testet som 5-serie (sedan); Touring er ikke testet særskilt'],
  'audi-a6-avant-e-tron': ['Audi', 'A6 e-tron', 2025, 'Testet som A6 e-tron; Avant er ikke testet særskilt'],
  'audi-a6-sportback-e-tron': ['Audi', 'A6 e-tron', 2025],
  'audi-q4-e-tron': ['Audi', 'Q4 e-tron', 2021],
  'audi-q4-sportback-e-tron': ['Audi', 'Q4 e-tron', 2021, 'Testet som Q4 e-tron; Sportback er ikke testet særskilt'],
  'audi-q6-e-tron': ['Audi', 'Q6 e-tron', 2024],
  'audi-q6-sportback-e-tron': ['Audi', 'Q6 e-tron', 2024, 'Testet som Q6 e-tron; Sportback er ikke testet særskilt'],
  'byd-atto-3': ['BYD', 'ATTO 3', 2022],
  'byd-dolphin': ['BYD', 'DOLPHIN', 2023],
  'byd-dolphin-surf': ['BYD', 'DOLPHIN SURF', 2025],
  'byd-seal': ['BYD', 'SEAL', 2023],
  'byd-seal-u': ['BYD', 'SEAL-U', 2023],
  'byd-sealion-7': ['BYD', 'SEALION 7', 2025],
  'byd-tang': ['BYD', 'TANG', 2023],
  'ds-n-8': ['DS', 'N°8', 2025],
  'hongqi-ehs7': ['Hongqi', 'EHS7', 2025],
  'jeep-avenger': ['Jeep', 'Avenger', 2024],
  'jeep-compass': ['Jeep', 'Compass', 2025],
  'lexus-rz': ['Lexus', 'RZ', 2023],
  'mercedes-benz-cla': ['Mercedes-Benz', 'CLA', 2025],
  'mercedes-benz-cla-shooting-brake': ['Mercedes-Benz', 'CLA', 2025, 'Testet som CLA; Shooting Brake er ikke testet særskilt'],
  'mercedes-benz-eqe': ['Mercedes-Benz', 'EQE', 2022],
  'mercedes-benz-eqe-suv': ['Mercedes-Benz', 'EQE SUV', 2023],
  'mercedes-benz-eqs': ['Mercedes-Benz', 'EQS', 2021],
  'mini-aceman': ['MINI', 'Aceman', 2025],
  'mini-cooper': ['MINI', 'Cooper E', 2025],
  'mini-countryman': ['MINI', 'Countryman', 2024],
  'nio-el6': ['NIO', 'EL6', 2024],
  'nio-et5': ['NIO', 'ET5', 2023],
  'nio-et5-touring': ['NIO', 'ET5', 2023, 'Testet som ET5; Touring er ikke testet særskilt'],
  'opel-grandland-electric': ['Opel', 'Grandland', 2025],
  'peugeot-e-3008': ['Peugeot', '3008', 2025],
  'peugeot-e-5008': ['Peugeot', '5008', 2025],
  'polestar-2': ['Polestar', '2', 2021],
  'polestar-3': ['Polestar', '3', 2025],
  'polestar-4': ['Polestar', '4', 2025],
  'porsche-macan-electric': ['Porsche', 'Macan', 2024],
  'toyota-urban-cruiser': ['Toyota', 'Urban Cruiser', 2025],
  'xpeng-g9': ['XPENG', 'G9', 2023],
  'tesla-model-3': ['Tesla', 'Model 3', 2025],
  'tesla-model-y': ['Tesla', 'Model Y', 2025],
  'toyota-bz4x': ['Toyota', 'bZ4X', 2025],
  'volkswagen-id-3-neo': ['Volkswagen', 'ID.3', 2025],
  'volvo-ex30': ['Volvo', 'EX30', 2024],
  'volvo-ex60': ['Volvo', 'EX60', 2026],
  'volvo-ex90': ['Volvo', 'EX90', 2024],
  'volkswagen-id-4': ['Volkswagen', 'ID.4', 2025],
  'volkswagen-id-5': ['Volkswagen', 'ID.5', 2021],
  'volkswagen-id-7': ['Volkswagen', 'ID.7', 2023],
  'volkswagen-id-7-tourer': ['Volkswagen', 'ID.7', 2023, 'Testet som ID.7; Tourer er ikke testet særskilt'],
  'xpeng-g6': ['XPENG', 'G6', 2024],
};

interface Assessment {
  id: string;
  ratingYear: number;
  publicationDate: string | null;
  resultApplicability: string | null;
  carSafety: { hasSafetyPack: boolean; safetyRatingStars: number } | null;
  make: { name: string };
  model: { name: string };
  testedVariant: { genericVariantData?: { variantName?: string | null } } | null;
}

function fetchAll(): Assessment[] {
  const out: Assessment[] = [];
  for (let offset = 0; ; offset += 100) {
    const q = new URLSearchParams({ 'assessmentType.code': 'CAR_SAFETY', limit: '100', offset: String(offset), path: '/assessments', sort: 'ratingYear:desc' });
    const page = JSON.parse(execFileSync('curl', ['-sL', '-m', '60', '-A', UA, `${API}?${q}`], { encoding: 'utf8', maxBuffer: 64 << 20 }));
    out.push(...page.items);
    if (offset + page.items.length >= page.meta.totalCount || !page.items.length) break;
  }
  return out;
}

const text = (html: string | null) => (html ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const all = fetchAll();
console.log(`Euro NCAP: ${all.length} vurderinger hentet`);

const variants: { variant_id: string; key: string }[] = [];
for (const f of readdirSync(join(root, 'data/families')).filter((f) => f.endsWith('.json') && f !== 'euroncap.json')) {
  for (const v of JSON.parse(readFileSync(join(root, 'data/families', f), 'utf8')).variants) variants.push({ variant_id: v.variant_id, key: modelKey(v) });
}

const observations: any[] = [];
const report: string[] = [];
for (const key of [...new Set(variants.map((v) => v.key))].sort()) {
  const spec = MODELS[key];
  if (!spec) { report.push(`${key}: ingen Euro NCAP-model angivet`); continue; }
  const [make, model, minYear, forcedNote] = spec;
  const matches = all.filter((a) => a.make.name === make && a.model.name === model && a.ratingYear >= minYear && a.carSafety);
  const base = matches.filter((a) => !a.carSafety!.hasSafetyPack).sort((a, b) => b.ratingYear - a.ratingYear)[0];
  if (!base) { report.push(`${key}: ingen gældende vurdering (${make} ${model} fra ${minYear})`); continue; }
  if (base.ratingYear < thisYear - 6) { report.push(`${key}: vurderingen fra ${base.ratingYear} er udløbet`); continue; }
  const pack = matches.find((a) => a.carSafety!.hasSafetyPack && a.ratingYear === base.ratingYear);
  const appliesTo = text(base.resultApplicability);
  const allCars = /^all\b/i.test(appliesTo) && !forcedNote;
  const context: Record<string, string | number> = {
    rating_year: base.ratingYear,
    euroncap_id: base.id,
    applies_to: appliesTo || 'ikke oplyst',
  };
  const tested = base.testedVariant?.genericVariantData?.variantName?.trim();
  if (tested) context.tested_variant = tested;
  if (pack) context.with_safety_pack = `${pack.carSafety!.safetyRatingStars} stjerner med ekstra sikkerhedspakke`;
  if (forcedNote) context.note = forcedNote;
  for (const v of variants.filter((x) => x.key === key)) {
    observations.push({
      variant_id: v.variant_id, facet_id: 'euroncap_stars', value: base.carSafety!.safetyRatingStars, unit: 'stk.',
      evidence_kind: 'independent', source_id: SOURCE_ID, checked_at: now, tested_at: base.publicationDate ? base.publicationDate.slice(0, 10) : null,
      context, applicability: allCars ? 'equivalent' : 'model_level', missing_reason: null,
    });
  }
  report.push(`${key}: ${base.carSafety!.safetyRatingStars}★ (${base.ratingYear}${pack ? `, ${pack.carSafety!.safetyRatingStars}★ med pakke` : ''}) · ${allCars ? 'alle biler' : 'modelniveau'}`);
}

const path = join(root, 'data/families/euroncap.json');
const fam = { family: 'euroncap', note: 'Euro NCAP-stjerner. Genereres af scripts/import-euroncap.ts – rediger ikke i hånden.', variants: [], offers: [], observations };
const strip = (x: any) => JSON.stringify(x, (k, v) => (k === 'checked_at' ? undefined : v));
let old: any = null;
try { old = JSON.parse(readFileSync(path, 'utf8')); } catch {}
if (!old || strip(old) !== strip(fam)) writeFileSync(path, JSON.stringify(fam, null, 2) + '\n');

const sources = JSON.parse(readFileSync(join(root, 'data/sources.json'), 'utf8'));
if (!sources.some((s: any) => s.source_id === SOURCE_ID)) {
  sources.push({
    source_id: SOURCE_ID, url: 'https://www.euroncap.com/assessments/', publisher: 'Euro NCAP', kind: 'independent_test', reuse_status: 'link_only',
    verified_on: now.slice(0, 10),
    scope: 'Samlet stjernerating (Car Safety) pr. model med testår, testet variant og hvilke biler vurderingen gælder for. Vurderinger udløber efter 6 år. Stjerner fra forskellige protokolår kan ikke sammenlignes direkte.',
  });
  writeFileSync(join(root, 'data/sources.json'), JSON.stringify(sources, null, 2) + '\n');
}
console.log(report.join('\n'));
console.log(`${observations.length} observationer skrevet til data/families/euroncap.json`);
