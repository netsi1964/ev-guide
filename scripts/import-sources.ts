// Henter daterede danske importørdata og skriver variantfamilier til data/families (PRD-FEAT-007).
// Kør: npx tsx scripts/import-sources.ts   (kræver adgang til www.volkswagen.dk og www.toyota.dk)
// Uændrede data efterlader filerne urørt (checked_at ændres ikke unødigt).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const today = new Date().toISOString().slice(0, 10);
const now = `${today}T12:00:00Z`;
const UA = 'Mozilla/5.0 (compatible; ev-guide-importer)';

const curl = (url: string) => execFileSync('curl', ['-sL', '-m', '60', '-A', UA, url], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ');
const num = (s: string) => Number((s.match(/[\d.,]+/)?.[0] ?? 'NaN').replace(/\./g, '').replace(',', '.'));
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

type Obs = Record<string, any>;
const facetUnits: Record<string, string | null> = {};
for (const f of JSON.parse(readFileSync(join(root, 'data/facets.json'), 'utf8'))) facetUnits[f.facet_id] = f.unit;

function mk(source_id: string) {
  const observations: Obs[] = [];
  return {
    observations,
    add(variant_id: string, facet_id: string, value: any, o: Partial<Obs> = {}) {
      if (!(facet_id in facetUnits)) throw new Error(`Ukendt facet ${facet_id}`);
      observations.push({
        variant_id, facet_id, value, unit: facetUnits[facet_id], evidence_kind: 'factory', source_id,
        checked_at: now, tested_at: null, context: {}, applicability: 'exact', missing_reason: null, ...o,
      });
    },
  };
}

function writeFamily(file: string, fam: any) {
  mkdirSync(join(root, 'data/families'), { recursive: true });
  const path = join(root, 'data/families', file);
  const strip = (x: any) => JSON.stringify(x, (k, v) => (k === 'checked_at' ? undefined : v));
  if (existsSync(path)) {
    const old = JSON.parse(readFileSync(path, 'utf8'));
    if (strip(old) === strip(fam)) {
      console.log(`${file}: uændret`);
      return;
    }
  }
  writeFileSync(path, JSON.stringify(fam, null, 2) + '\n');
  console.log(`${file}: opdateret (${fam.variants.length} varianter)`);
}

// ---------- Volkswagen ID.3 Neo ----------
function vw() {
  const url = 'https://www.volkswagen.dk/app/da/prisliste/id3-neo/';
  const html = curl(url);
  const text = decode(html.replace(/<script[^>]*>[\s\S]*?<\/script>|<style[^>]*>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
  const stamp = text.match(/Prisliste udskrevet pr\. (\d{2})-(\d{2})-(\d{4})/);
  if (!stamp) throw new Error('VW: prislistedato ikke fundet');
  const listDate = `${stamp[3]}-${stamp[2]}-${stamp[1]}`;
  const re = /(ID\.3 Neo ([A-Za-z]+) (\d+) hk) (\d+) km Rækkevidde \d+ HK Ydelse (\d+) kW \/ (\d+) kW Ladeeffekt \(AC\/DC\) ([\d,]+) kWh\/100km Forbrug [^L]*?\/ (\d+) min Ladetid \(AC 0-100% \/ DC 10-80%\) (\d+) kWh \/ (\d+) kWh Batterikapacitet \(Netto\/Brutto\) (\d+) kr\. Halvårlig CO 2 -ejerafgift Vejledende pris ([\d.]+) kr/g;
  const { observations: observations, add } = mk('src-vw-id3-neo-prisliste');
  const variants: any[] = [], offers: any[] = [];
  for (const m of text.matchAll(re)) {
    const [, , trim, hk, range, ac, dc, cons, dcMin, net, gross, tax, price] = m;
    const id = `vw-id3-neo-${slug(trim)}-${hk}hk`;
    variants.push({ variant_id: id, market: 'DK', brand: 'Volkswagen', model: 'ID.3 Neo', generation: 'Neo', model_year: null, trim: `${trim} ${hk} hk`, battery_key: `${net}kwh-netto`, drivetrain: 'rwd', order_status: 'unknown', predecessor_id: null, status: 'active' });
    offers.push({ offer_id: `${id}-list`, variant_id: id, kind: 'list', price_dkk: num(price), delivery_dkk: null, conditions: `Vejledende pris pr. ${listDate}. Forhandleren fastsætter egne priser; levering er ikke specificeret på prislisten.`, option_ids: [], valid_from: null, valid_until: null, source_id: 'src-vw-id3-neo-prisliste', checked_at: now });
    const tc = { listed_on: listDate };
    add(id, 'range_wltp_km', Number(range), { context: { method: 'WLTP' } });
    add(id, 'consumption_mixed', num(cons), { context: { method: 'WLTP', note: 'WLTP-forbrug jf. importør; regnes som målt ved stik' } });
    add(id, 'ac_kw', Number(ac), { context: tc });
    add(id, 'dc_peak_kw', Number(dc), { context: tc });
    add(id, 'dc_10_80_min', Number(dcMin), { context: { soc: '10-80%', temperature_c: 23, charger: 'tilsvarende ladeeffekt', ...tc } });
    add(id, 'usable_kwh', Number(net), { context: { gross_kwh: Number(gross) } });
    add(id, 'tax_half_year_dkk', num(tax), { context: tc });
  }
  if (variants.length < 3) throw new Error(`VW: kun ${variants.length} varianter parset – siden kan være ændret`);
  writeFamily('vw-id3-neo.json', { family: 'vw-id3-neo', variants, offers, observations });
  return listDate;
}

// ---------- Toyota bZ4X ----------
function toyota() {
  const url = 'https://www.toyota.dk/nye-biler/bz4x/priser';
  const html = curl(url);
  const m = html.match(/<div id="tor-[^"]+-data"[^>]*>([\s\S]*?)<\/div>/);
  if (!m) throw new Error('Toyota: datablok ikke fundet');
  const model = JSON.parse(decode(m[1])).gradeSelectorModel.model;
  const { observations, add } = mk('src-toyota-bz4x-priser');
  const variants: any[] = [], offers: any[] = [];
  for (const g of model.gradeBodyTypes) {
    const grade: string = g.grade.name;
    const feat: string = (g.grade.features as string).replace(/<[^>]+>/g, ' | ');
    const dc = feat.match(/(\d+) kW DC/)?.[1] ?? feat.match(/hurtiglader \((\d+) kW DC\)/)?.[1] ?? feat.match(/hurtiglader\s*\((\d+) kW DC\)/)?.[1];
    const ac = feat.match(/(\d+) kW AC/)?.[1];
    for (const e of g.engines) {
      const kw = e.name.match(/^(\d+) kW\/([\d,]+) kWh/);
      if (!kw) continue;
      for (const t of e.transmissions) {
        for (const w of t.wheeldrives) {
          const id = `toyota-bz4x-${slug(grade)}-${kw[1]}kw-${w.code}`;
          const spec = (c: string) => w.specs.find((s: any) => s.code === c);
          const range = spec('percombined'), cons = spec('eccombinedwltp');
          const lo = (v: string) => Number(v.split('-')[0].trim().replace(',', '.'));
          const hi = (v: string) => Number(v.split('-').pop()!.trim().replace(',', '.'));
          const hitch = e.equipment.find((q: any) => q.name.startsWith('Anhængertræk') && q.price);
          variants.push({ variant_id: id, market: 'DK', brand: 'Toyota', model: 'bZ4X', generation: '2026', model_year: null, trim: `${grade} ${kw[1]} kW ${w.name}`, battery_key: `${kw[2].replace(',', '.')}kwh`, drivetrain: w.code === '4wd' ? 'awd' : 'fwd', order_status: e.soldOut ? 'sold_out' : 'orderable', predecessor_id: null, status: 'active' });
          offers.push({ offer_id: `${id}-list`, variant_id: id, kind: 'list', price_dkk: w.price.list, delivery_dkk: 0, conditions: 'Pris inkl. moms, registreringsafgift og levering; baseret på 2026-afgifter. Kan ændres uden varsel.', option_ids: [], valid_from: null, valid_until: null, source_id: 'src-toyota-bz4x-priser', checked_at: now });
          if (range) {
            const rng = range.value.includes('-');
            add(id, 'range_wltp_km', lo(range.value), { context: { method: 'WLTP', ...(rng ? { range_note: `${range.value} km afhængigt af hjul/udstyr; laveste værdi vist` } : {}) } });
          }
          if (cons) {
            const rng = cons.value.includes('-');
            add(id, 'consumption_mixed', hi(cons.value) / 10, { context: { method: 'WLTP', note: 'Wh/km omregnet til kWh/100 km; WLTP regnes som målt ved stik', ...(rng ? { range_note: `${cons.value} Wh/km; højeste værdi vist` } : {}) } });
          }
          if (ac) add(id, 'ac_kw', Number(ac), { context: { source_text: 'Udstyrsliste for udstyrsniveauet' } });
          if (dc) add(id, 'dc_peak_kw', Number(dc), { context: { source_text: 'Udstyrsliste for udstyrsniveauet' } });
          add(id, 'dc_10_80_min', 30, { applicability: 'model_level', context: { note: 'Cirka 30 min. oplyst for modellen, ikke pr. variant', soc: '10-80%' } });
          if (hitch) add(id, 'tow_hitch_available', true, { context: { option: hitch.name, option_price_dkk: hitch.price.list } });
        }
      }
    }
  }
  if (variants.length < 3) throw new Error(`Toyota: kun ${variants.length} varianter parset`);
  writeFamily('toyota-bz4x.json', { family: 'toyota-bz4x', variants, offers, observations });
}


// ---------- Xpeng G6 (prisliste-PDF) ----------
function xpeng() {
  const url = 'https://s-cdn.xpeng.com/commoncms/prod/2025-12-05/4567c77317fb4f9bb6ded77c08ab7be2.pdf';
  const file = join(tmpdir(), 'xpeng-g6.pdf');
  execFileSync('curl', ['-sL', '-m', '60', '-A', UA, '-o', file, url]);
  const text = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
  const row = (label: string): string[] => {
    const line = text.split('\n').find((l) => l.trim().startsWith(label));
    if (!line) throw new Error(`Xpeng: række '${label}' ikke fundet`);
    return line.trim().slice(label.length).trim().split(/\s{2,}/);
  };
  const names = row('Variant');
  const price = row('Frapriser').map((x) => num(x.replace(/,-$/, '')));
  const drive = row('Drivlinje').map((x) => (x.startsWith('AWD') ? 'awd' : 'rwd'));
  const range = row('Rækkevidde (WLTP)').map((x) => num(x));
  const chg = row('AC/DC ladeeffekt (kW)').map((x) => x.split('/').map((n) => num(n)));
  const dcMin = row('Opladningstid på lynlader DC (10-80%)').map((x) => num(x));
  const tow = row('Trækvægt (kg)').map((x) => num(x));
  const batt = row('Batteristørrelse (Brutto kWh)').map((x) => x.replace('LFP', '').trim());
  const cons = row('Energiforbrug (kWh/100 km)').map((x) => num(x));
  const tax = Number(text.match(/Halvårlig grøn ejerafgift (\d+) kr/)?.[1]);
  const chem = row('Batteritype')[0];
  const len = row('Længde x bredde x højde (mm)').map((x) => Number(x.split('x')[0].trim()));
  const { observations, add } = mk('src-xpeng-g6-prisliste');
  const variants: any[] = [], offers: any[] = [];
  names.forEach((n, i) => {
    const id = `xpeng-g6-${slug(n)}`;
    variants.push({ variant_id: id, market: 'DK', brand: 'Xpeng', model: 'G6', generation: 'Nuværende', model_year: null, trim: n, battery_key: `${batt[i].replace(',', '.')}kwh-brutto`, drivetrain: drive[i], order_status: 'unknown', predecessor_id: null, status: 'active' });
    offers.push({ offer_id: `${id}-list`, variant_id: id, kind: 'list', price_dkk: price[i], delivery_dkk: null, conditions: 'Frapris fra prisliste-PDF publiceret 2025-12-05; aktualitet i dag er ikke bekræftet. Levering ikke specificeret.', option_ids: [], valid_from: '2025-12-05', valid_until: null, source_id: 'src-xpeng-g6-prisliste', checked_at: now });
    add(id, 'range_wltp_km', range[i], { context: { method: 'WLTP' } });
    add(id, 'consumption_mixed', cons[i], { context: { method: 'WLTP', note: 'Regnes som målt ved stik' } });
    add(id, 'ac_kw', chg[i][0]);
    add(id, 'dc_peak_kw', chg[i][1], { context: { note: 'Som oplyst i prislisten (AC/DC ladeeffekt); usædvanligt højt tal – kontrollér' } });
    add(id, 'dc_10_80_min', dcMin[i], { context: { soc: '10-80%' } });
    add(id, 'tow_braked_kg', tow[i], { context: { note: 'Oplyst som trækvægt' } });
    add(id, 'battery_chemistry', chem);
    add(id, 'length_mm', len[i]);
    add(id, 'tax_half_year_dkk', tax);
  });
  if (variants.length < 2) throw new Error('Xpeng: for få varianter');
  writeFamily('xpeng-g6.json', { family: 'xpeng-g6', variants, offers, observations });
}

// ---------- Leapmotor (modelsider) ----------
function leapmotor() {
  const models: [string, string, string | null][] = [
    ['b03x', 'B03X', null],
    ['b05', 'B05', 'rwd'],
    ['b10', 'B10', null],
  ];
  const trunk: Record<string, number> = { b03x: 405, b10: 525 };
  for (const [slugName, model, drive] of models) {
    const url = `https://leapmotor.dk/modeller/${slugName}/`;
    const html = curl(url);
    const text = decode(html.replace(/<script[^>]*>[\s\S]*?<\/script>|<style[^>]*>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
    const sid = `src-leapmotor-${slugName}`;
    const { observations, add } = mk(sid);
    const variants: any[] = [], offers: any[] = [];
    const re = /(Life|Design) (?:Rækkevidde: Op til \d+ km Maks\. ladeeffekt DC: (\d+) kW Batteristørrelse: ([\d,]+) kWh )?(?:Hurtig levering! )?Fra ([\d.]+) kr\..*?Forbrug: ([\d,]+) kWh\/100 km\. Rækkevidde: (\d+) km\. Halvårlig grøn ejerafgift (\d+) kr/g;
    for (const m of text.matchAll(re)) {
      const [, trim, dc, kwh, price, cons, range, tax] = m;
      const id = `leapmotor-${slugName}-${slug(trim)}`;
      variants.push({ variant_id: id, market: 'DK', brand: 'Leapmotor', model, generation: 'Nuværende', model_year: null, trim, battery_key: kwh ? `${kwh.replace(',', '.')}kwh` : 'ukendt', drivetrain: drive ?? 'unknown', order_status: 'orderable', predecessor_id: null, status: 'active' });
      offers.push({ offer_id: `${id}-list`, variant_id: id, kind: 'list', price_dkk: num(price), delivery_dkk: null, conditions: 'Fra-pris på modelside inkl. Oplad 15 fra Norlys; gælder så længe lager haves. Levering ikke specificeret.', option_ids: [], valid_from: null, valid_until: null, source_id: sid, checked_at: now });
      add(id, 'range_wltp_km', Number(range), { context: { method: 'WLTP' } });
      add(id, 'consumption_mixed', num(cons), { context: { method: 'WLTP', note: 'Regnes som målt ved stik' } });
      add(id, 'tax_half_year_dkk', Number(tax));
      if (dc) add(id, 'dc_peak_kw', Number(dc), { context: { note: 'Feltet «Maks. ladeeffekt DC»; ladetekst på samme side nævner en anden effekt – variantmatch afklares redaktionelt' } });
      if (trunk[slugName]) add(id, 'trunk_l', trunk[slugName], { context: { note: 'Fra markedsføringstekst; målemetode ikke angivet' } });
    }
    if (!variants.length) throw new Error(`Leapmotor ${model}: ingen varianter parset`);
    writeFamily(`leapmotor-${slugName}.json`, { family: `leapmotor-${slugName}`, variants, offers, observations });
  }
}

// ---------- Renault (prisliste-PDF'er, positionsbaseret tabelparsing) ----------
type W = { x: number; y: number; x2: number; t: string };
const MONTHS: Record<string, string> = { januar: '01', februar: '02', marts: '03', april: '04', maj: '05', juni: '06', juli: '07', august: '08', september: '09', oktober: '10', november: '11', december: '12' };

function pdfPages(file: string): W[][] {
  const xml = execFileSync('pdftotext', ['-bbox', file, '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return xml.split('<page ').slice(1).map((p) =>
    [...p.matchAll(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="[\d.]+">([^<]*)<\/word>/g)].map((m) => ({ x: +m[1], y: +m[2], x2: +m[3], t: decode(m[4]) }))
  );
}

function renault() {
  const base = 'https://edge.sitecorecloud.io/hedinitaban27a1-hedin8837-prod5c4b-4604/media/project/hedin/distribution-cars/renaultdksite/cardocuments';
  const models: { key: string; file: string; model: string; title: RegExp }[] = [
    { key: 'r5', file: 'prisliste-renault-5-e-tech-electric.pdf', model: '5 E-Tech', title: /Renault 5/ },
    { key: 'r4', file: 'prisliste-renault-4-e-tech-electric.pdf', model: '4 E-Tech', title: /Renault 4/ },
    { key: 'megane', file: 'prisliste-megane-e-tech-electric.pdf', model: 'Megane E-Tech', title: /Megane/ },
    { key: 'scenic', file: 'prisliste-scenic-e-tech-electric.pdf', model: 'Scenic E-Tech', title: /Scenic/ },
    { key: 'twingo', file: 'prisliste-twingo-e-tech-electric.pdf', model: 'Twingo E-Tech', title: /Twingo/ },
  ];
  for (const m of models) {
    const url = `${base}/${m.file}`;
    const file = join(tmpdir(), `renault-${m.key}.pdf`);
    execFileSync('curl', ['-sL', '-m', '60', '-A', UA, '-o', file, url]);
    const sid = `src-renault-${m.key}-prisliste`;
    const page = pdfPages(file).find((p) => {
      const text = p.map((w) => w.t).join(' ');
      return m.title.test(text) && /gældende fra/.test(text) && p.some((w) => w.t === 'kr.');
    });
    if (!page) throw new Error(`Renault ${m.model}: prisside ikke fundet`);
    const text = page.map((w) => w.t).join(' ');
    const d = [...text.matchAll(/gældende fra (\d+)\.\s*(\w+)(?: og)?(?: til| og til)\s*(\d+)\.\s*(\w+)\s*(\d{4})/gi)].pop(); // sidste = tabellens egen periode
    if (!d) throw new Error(`Renault ${m.model}: gyldighedsperiode ikke fundet`);
    const year = d[5];
    const valid_from = `${year}-${MONTHS[d[2].toLowerCase()]}-${d[1].padStart(2, '0')}`;
    const valid_until = `${year}-${MONTHS[d[4].toLowerCase()]}-${d[3].padStart(2, '0')}`;
    // gruppér til linjer
    const sorted = [...page].sort((a, b) => a.y - b.y || a.x - b.x);
    const lines: W[][] = [];
    for (const w of sorted) {
      const l = lines.find((ln) => Math.abs(ln[0].y - w.y) < 2.5);
      if (l) l.push(w);
      else lines.push([w]);
    }
    lines.forEach((l) => l.sort((a, b) => a.x - b.x));
    const specRows = lines.filter((l) => l[0].x < 45 && /^\d{2,3}(,\d)?$/.test(l[0].t) && /^\d{2,3}$/.test(l[1]?.t ?? '') && l[2]?.t === '0' && l.some((w) => w.t === 'km.'));
    if (!specRows.length) throw new Error(`Renault ${m.model}: ingen specifikationsrækker`);
    const firstY = specRows[0][0].y;
    const headers = page
      .filter((w) => w.y < firstY && w.y > firstY - 40 && /^(EVOLUTION|TECHNO|ICONIC|ROLAND|ESPRIT)$/.test(w.t))
      .map((w) => ({ x: w.x, name: ({ EVOLUTION: 'Evolution', TECHNO: 'Techno', ICONIC: 'Iconic', ROLAND: 'Roland Garros', ESPRIT: 'Esprit Alpine' } as Record<string, string>)[w.t] }));
    if (!headers.length) throw new Error(`Renault ${m.model}: udstyrsniveauer ikke fundet`);
    const prices: { x: number; y: number; x2: number; v: number }[] = [];
    page.forEach((w, i) => {
      if (/^\d{2,3}\.\d{3}$/.test(w.t) && page[i + 1]?.t === 'kr.') prices.push({ x: w.x, y: w.y, x2: page[i + 1].x2, v: num(w.t) });
    });
    const stockMarks = page.filter((w) => /^\(?lagerbiler\)?$/i.test(w.t));
    const rows = specRows.map((l) => {
      const t = l.map((w) => w.t);
      const kmIdx = t.indexOf('km.');
      return { y: l[0].y, kwh: t[0].replace(',', '.'), hk: t[1], cons: t.find((x) => /^\d+[.,]\d+(-\d+[.,]\d+)?$/.test(x))!, range: t[kmIdx - 1], tax: Number(t[kmIdx + 1]) };
    });
    const { observations, add } = mk(sid);
    const variants: any[] = [], offers: any[] = [];
    for (const p of prices) {
      const row = rows.reduce((b, r) => (Math.abs(r.y - p.y) < Math.abs(b.y - p.y) ? r : b));
      if (Math.abs(row.y - p.y) > 12) continue;
      const col = headers.reduce((b, h) => (Math.abs(h.x - p.x) < Math.abs(b.x - p.x) ? h : b));
      const lo = (v: string) => Number(v.split('-')[0].replace(',', '.'));
      const hi = (v: string) => Number(v.split('-').pop()!.replace(',', '.'));
      const stock = stockMarks.some((s) => (Math.abs(s.y - p.y) < 3 ? s.x >= p.x2 - 2 && s.x - p.x2 < 40 : s.y > p.y && s.y - p.y < 14 && Math.abs(s.x - p.x) < 12));
      const id = `renault-${m.key}-${slug(col.name)}-${slug(row.kwh)}kwh-${lo(row.range)}km${stock ? "-lager" : ""}`;
      if (variants.some((v) => v.variant_id === id)) continue;
      variants.push({ variant_id: id, market: 'DK', brand: 'Renault', model: m.model, generation: 'Nuværende', model_year: null, trim: `${col.name} ${row.kwh} kWh ${row.hk} hk`, battery_key: `${row.kwh}kwh`, drivetrain: 'unknown', order_status: stock ? 'orderable' : 'unknown', predecessor_id: null, status: 'active' });
      offers.push({ offer_id: `${id}-list`, variant_id: id, kind: 'list', price_dkk: p.v, delivery_dkk: null, conditions: `Vejledende pris fra prisliste gældende ${valid_from} til ${valid_until}${stock ? '; gælder lagerbil' : ''}. Levering ikke specificeret.`, option_ids: [], valid_from, valid_until, source_id: sid, checked_at: now });
      add(id, 'range_wltp_km', lo(row.range), { context: { method: 'WLTP', ...(row.range.includes('-') ? { range_note: `${row.range} km; laveste værdi vist` } : {}) } });
      add(id, 'consumption_mixed', hi(row.cons), { context: { method: 'WLTP', note: 'Regnes som målt ved stik', ...(row.cons.includes('-') ? { range_note: `${row.cons} kWh/100 km; højeste værdi vist` } : {}) } });
      add(id, 'tax_half_year_dkk', row.tax);
    }
    if (!variants.length) throw new Error(`Renault ${m.model}: ingen varianter parset`);
    writeFamily(`renault-${m.key}.json`, { family: `renault-${m.key}`, variants, offers, observations });
    renaultSources.push({ source_id: sid, url, publisher: 'Renault Danmark (RN Nordic)', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: `Prisliste ${m.model}, gældende ${valid_from} til ${valid_until}: pris, WLTP-rækkevidde, forbrug, ejerafgift pr. udstyrsniveau.` });
  }
}
const renaultSources: any[] = [];

const listDate = vw();
toyota();
xpeng();
leapmotor();
renault();

// Kilder og dækning
const srcPath = join(root, 'data/sources.json');
const sources = [
  { source_id: 'src-vw-id3-neo-prisliste', url: 'https://www.volkswagen.dk/app/da/prisliste/id3-neo/', publisher: 'Volkswagen Danmark (Skandinavisk Motor Co.)', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: `Prisliste ID.3 Neo, udskrevet pr. ${listDate}: pris, rækkevidde, forbrug, ladeeffekter, ladetid, batteri, ejerafgift.` },
  { source_id: 'src-xpeng-g6-prisliste', url: 'https://s-cdn.xpeng.com/commoncms/prod/2025-12-05/4567c77317fb4f9bb6ded77c08ab7be2.pdf', publisher: 'Xpeng Danmark', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: 'Prisliste-PDF for G6 (publiceret 2025-12-05): frapriser, WLTP, ladeeffekt, trækvægt, forbrug, ejerafgift. Nyere prisliste kan findes.' },
  ...['b03x', 'b05', 'b10'].map((m) => ({ source_id: `src-leapmotor-${m}`, url: `https://leapmotor.dk/modeller/${m}/`, publisher: 'Leapmotor Danmark (Wismo Group)', kind: 'importer_spec', reuse_status: 'link_only', verified_on: today, scope: `Modelside ${m.toUpperCase()}: fra-priser, rækkevidde, forbrug, ejerafgift pr. udstyrsniveau.` })),
  ...renaultSources,
  { source_id: 'src-toyota-bz4x-priser', url: 'https://www.toyota.dk/nye-biler/bz4x/priser', publisher: 'Toyota Danmark', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: 'bZ4X priser og WLTP-data pr. udstyrsniveau og motor; trækkrog som tilvalg.' },
];
const prev = existsSync(srcPath) ? JSON.parse(readFileSync(srcPath, 'utf8')) : [];
const same = JSON.stringify(prev.map((s: any) => ({ ...s, verified_on: '' }))) === JSON.stringify(sources.map((s) => ({ ...s, verified_on: '' })));
if (!same) writeFileSync(srcPath, JSON.stringify(sources, null, 2) + '\n');
