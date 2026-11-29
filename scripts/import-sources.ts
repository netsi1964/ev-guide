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
  const dims = row('Længde x bredde x højde (mm)').map((x) => x.split('x').map((n) => Number(n.trim())));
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
    add(id, 'length_mm', dims[i][0]);
    add(id, 'height_mm', dims[i][2]);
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

// ---------- Ford (katalog.ford.dk prislister) ----------
const extraSources: any[] = [];
function ford() {
  for (const [key, model] of [['explorer', 'Explorer'], ['capri', 'Capri'], ['mustang-mach-e', 'Mustang Mach-E']]) {
    const url = `https://katalog.ford.dk/prislister/personbiler/${key}/`;
    const html = curl(url);
    const pt = html.match(/"pageTexts":\["((?:[^"\\]|\\.)*)"/);
    if (!pt) throw new Error(`Ford ${model}: pageTexts ikke fundet`);
    const text: string = JSON.parse(`"${pt[1]}"`);
    const date = text.match(/Vejl\. prisliste d\. (\d+)\/(\d+)-(\d{4})/);
    if (!date) throw new Error(`Ford ${model}: prislistedato ikke fundet`);
    const listDate = `${date[3]}-${date[2].padStart(2, '0')}-${date[1].padStart(2, '0')}`;
    const hStart = text.indexOf('Vejl. udsalgspris Elbil');
    const head = text.slice(hStart, text.indexOf('SR = Standard'));
    const names = [...head.matchAll(/(Style|Select|Collection|Premium|GT) (RWD|AWD) (SR|UR)/g)].map((m) => ({ trim: m[1], drive: m[2], rng: m[3] }));
    const n = names.length;
    const take = (re: RegExp) => [...head.matchAll(re)].slice(0, n);
    const hk = take(/(\d+) kW\/(\d+) hk/g);
    const range = take(/(\d{3}) km/g).map((m) => Number(m[1]));
    const tow = take(/([\d.]+) \/ ([\d.]+) kg/g).map((m) => num(m[1]));
    const tax = take(/(?<![\d.])(\d{3}) kr\./g).map((m) => Number(m[1]));
    const price = take(/(\d{3}\.\d{3}) kr\./g).map((m) => num(m[1]));
    if (![hk, range, tow, tax, price].every((a) => a.length === n)) throw new Error(`Ford ${model}: kolonneantal passer ikke (${n})`);
    const tech = text.slice(text.indexOf('Tekniske specifikationer'));
    const labels = [...tech.slice(0, tech.indexOf('Batterikapacitet')).matchAll(/((?:Style|Select|Collection|Premium|GT) )?(RWD|AWD) (SR|UR)/g)].map((m) => `${m[1] ?? ''}${m[2]} ${m[3]}`.trim());
    const nums = (re: RegExp) => [...(tech.match(re)?.[1] ?? '').matchAll(/\d+/g)].map((m) => Number(m[0]));
    const batt = nums(/Batterikapacitet \(Netto\) ((?:\d+ kWh ?)+)/);
    const acdc = [...(tech.match(/Maks\. lade effekt \(AC\/DC\) ((?:\d+ \/ \d+ kW ?)+)/)?.[1] ?? '').matchAll(/(\d+) \/ (\d+) kW/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const dcMin = nums(/Lade tid \(DC\) \(10-80%\) ((?:\d+ min\. ?)+)/);
    if (!labels.length || batt.length !== labels.length || acdc.length !== labels.length || dcMin.length !== labels.length) throw new Error(`Ford ${model}: tekniske kolonner passer ikke`);
    const colOf = (v: { trim: string; drive: string; rng: string }) => {
      const full = labels.indexOf(`${v.trim} ${v.drive} ${v.rng}`);
      return full >= 0 ? full : labels.indexOf(`${v.drive} ${v.rng}`);
    };
    // Forbrug (Wh/km): layoutet varierer pr. model → afprøv række-/kolonnemajor og kræv fysisk rimelighed
    const cReg = tech.slice(tech.indexOf('Lade tid (DC)'), tech.indexOf('Bilens forbrug'));
    const tok = [...cReg.matchAll(/(\d{3}) Wh\/km|(?<=\s)-(?=\s)/g)].map((m) => (m[1] ? Number(m[1]) : null));
    const rowOf = (t: string) => (t === 'Style' || t === 'Select' ? 0 : t === 'Collection' ? 1 : 2);
    let cons: (number | null)[] | null = null;
    if (tok.length === 9 && labels.length === 3) {
      for (const layout of ['row', 'col']) {
        const vals = names.map((v, i) => {
          const c = colOf(v), r = rowOf(v.trim);
          return tok[layout === 'row' ? r * 3 + c : c * 3 + r];
        });
        const ok = vals.every((x, i) => {
          if (x == null) return false;
          const ratio = (batt[colOf(names[i])] * 1000) / range[i] / x;
          return ratio > 0.7 && ratio < 0.97;
        });
        if (ok) { cons = vals; break; }
      }
    }
    const sid = `src-ford-${key}-prisliste`;
    const { observations, add } = mk(sid);
    const variants: any[] = [], offers: any[] = [];
    names.forEach((v, i) => {
      const id = `ford-${key}-${slug(v.trim)}-${v.drive.toLowerCase()}-${v.rng.toLowerCase()}`;
      const c = colOf(v);
      variants.push({ variant_id: id, market: 'DK', brand: 'Ford', model, generation: 'Nuværende', model_year: null, trim: `${v.trim} ${v.drive} ${v.rng}`, battery_key: `${batt[c]}kwh-netto`, drivetrain: v.drive === 'AWD' ? 'awd' : 'rwd', order_status: 'orderable', predecessor_id: null, status: 'active' });
      offers.push({ offer_id: `${id}-list`, variant_id: id, kind: 'list', price_dkk: price[i], delivery_dkk: 0, conditions: `Vejledende pris fra prisliste d. ${listDate}; inkl. levering. Gælder så længe lager haves ved registrering i 2026.`, option_ids: [], valid_from: listDate, valid_until: '2026-12-31', source_id: sid, checked_at: now });
      add(id, 'range_wltp_km', range[i], { context: { method: 'WLTP' } });
      add(id, 'tow_braked_kg', tow[i], { context: { note: 'Maks. anhængervægt med bremser' } });
      add(id, 'tax_half_year_dkk', tax[i]);
      add(id, 'usable_kwh', batt[c], { context: { basis: 'netto' } });
      add(id, 'ac_kw', acdc[c][0]);
      add(id, 'dc_peak_kw', acdc[c][1]);
      add(id, 'dc_10_80_min', dcMin[c], { context: { soc: '10-80%' } });
      if (cons?.[i] != null) add(id, 'consumption_mixed', cons[i]! / 10, { context: { method: 'WLTP', note: 'Wh/km omregnet; regnes som målt ved stik' } });
    });
    writeFamily(`ford-${key}.json`, { family: `ford-${key}`, variants, offers, observations });
    extraSources.push({ source_id: sid, url, publisher: 'Ford Danmark', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: `Prisliste ${model} d. ${listDate}: pris inkl. levering, rækkevidde, trækvægt, ejerafgift, batteri (netto), ladeeffekt og -tid.` });
  }
}

// ---------- Cupra (cupra.dk prislister, samme format som VW) ----------
function cupra() {
  for (const key of ['born', 'tavascan', 'raval']) {
    const url = `https://www.cupra.dk/prisliste/${key}/`;
    const html = curl(url);
    const text = decode(html.replace(/<script[^>]*>[\s\S]*?<\/script>|<style[^>]*>[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
    const re = /CUPRA ([A-Za-z]+)(?: ([A-Za-z0-9+ ]+?))? (\d+) hk (\d+) km Rækkevidde \d+ HK Ydelse (\d+) kW \/ (\d+) kW Ladeeffekt \(AC\/DC\) ([\d,]+) kWh\/100km Forbrug [^L]*?\/ (\d+) min Ladetid \(AC 0-100% \/ DC 10-80%\) (\d+) kWh \/ (\d+) kWh Batterikapacitet \(Netto\/Brutto\) (\d+) kr\. Halvårlig CO 2 -ejerafgift Vejledende pris ([\d.]+) kr/g;
    const sid = `src-cupra-${key}-prisliste`;
    const { observations, add } = mk(sid);
    const variants: any[] = [], offers: any[] = [];
    const stockOnly = /gælder kun for biler på lager/.test(text);
    for (const m of text.matchAll(re)) {
      const [, model, trim, hk, range, ac, dc, cons, dcMin, net, gross, tax, price] = m;
      const id = `cupra-${key}-${slug(trim ?? 'basis')}-${hk}hk`;
      if (variants.some((v) => v.variant_id === id)) continue;
      variants.push({ variant_id: id, market: 'DK', brand: 'Cupra', model, generation: 'Nuværende', model_year: null, trim: `${trim ?? 'Basis'} ${hk} hk`, battery_key: `${net}kwh-netto`, drivetrain: 'unknown', order_status: 'orderable', predecessor_id: null, status: 'active' });
      offers.push({ offer_id: `${id}-list`, variant_id: id, kind: 'list', price_dkk: num(price), delivery_dkk: null, conditions: `Vejledende pris, gældende ved levering i 2026${stockOnly ? '; gælder kun biler på lager' : ''}. Levering ikke specificeret.`, option_ids: [], valid_from: null, valid_until: '2026-12-31', source_id: sid, checked_at: now });
      add(id, 'range_wltp_km', Number(range), { context: { method: 'WLTP' } });
      add(id, 'consumption_mixed', num(cons), { context: { method: 'WLTP', note: 'Regnes som målt ved stik' } });
      add(id, 'ac_kw', Number(ac));
      add(id, 'dc_peak_kw', Number(dc));
      add(id, 'dc_10_80_min', Number(dcMin), { context: { soc: '10-80%' } });
      add(id, 'usable_kwh', Number(net), { context: { gross_kwh: Number(gross) } });
      add(id, 'tax_half_year_dkk', num(tax));
    }
    if (!variants.length) {
      console.warn(`Cupra ${key}: ingen BEV-varianter parset (springes over)`);
      continue;
    }
    writeFamily(`cupra-${key}.json`, { family: `cupra-${key}`, variants, offers, observations });
    extraSources.push({ source_id: sid, url, publisher: 'Cupra Danmark (Skandinavisk Motor Co.)', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: `Prisliste Cupra ${key}: pris, rækkevidde, forbrug, ladeeffekter, ladetid, batteri, ejerafgift.` });
  }
}

// ---------- Nissan (prisliste-PDF'er) ----------
function nissan() {
  const N = 'https://www-europe.nissan-cdn.net/content/dam';
  const lists: [string, string, string][] = [
    ['leaf', 'Leaf', `${N}/Nissan/nissan_europe/vehicles/leaf/Leaf2025/Pricelist/LEAF_Kundeprisliste.pdf`],
    ['ariya', 'Ariya', `${N}/Nissan/dk/brochures/cpls/ARIYA_Prisliste.pdf`],
    ['micra', 'Micra', `${N}/Nissan/dk/brochures/cpls/Nissan_MICRA__Kundeprisliste.pdf`],
  ];
  for (const [key, model, url] of lists) {
    const file = join(tmpdir(), `nissan-${key}.pdf`);
    execFileSync('curl', ['-sL', '-m', '60', '-A', UA, '-o', file, url]);
    const text = execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' });
    const listDate = text.match(/^(\d{4}-\d{2}-\d{2})\s/m)?.[1];
    if (!listDate) throw new Error(`Nissan ${model}: prislistedato ikke fundet`);
    const sid = `src-nissan-${key}-prisliste`;
    const { observations, add } = mk(sid);
    const variants: any[] = [], offers: any[] = [];
    const lines = text.split('\n');
    let stockNext = false;
    for (const line of lines) {
      if (/Lagerkampagne/i.test(line)) { stockNext = true; continue; }
      const m = line.match(/^\s*(?:[A-Z]+ )?(\d+) kWh\s+Elektrisk\s+(.+?)\s{2,}(\S+)\s+(\d{3})\s+(\d{3})\s+([\d. ]+?)(?: kr\.)?\s*$/);
      if (!m) continue;
      const [, kwh, trim, drive, range, tax, price] = m;
      const stock = stockNext;
      stockNext = false;
      const id = `nissan-${key}-${slug(trim)}-${kwh}kwh${stock ? '-lager' : ''}`;
      if (variants.some((v) => v.variant_id === id)) continue;
      variants.push({ variant_id: id, market: 'DK', brand: 'Nissan', model, generation: 'Nuværende', model_year: null, trim: `${trim} ${kwh} kWh`, battery_key: `${kwh}kwh`, drivetrain: /4WD|4x4|Firehjul/i.test(drive) ? 'awd' : /2WD|Forhjul/i.test(drive) ? 'fwd' : 'unknown', order_status: 'orderable', predecessor_id: null, status: 'active' });
      offers.push({ offer_id: `${id}-list`, variant_id: id, kind: 'list', price_dkk: num(price.replace(/\s/g, '')), delivery_dkk: 0, conditions: `Vejledende pris fra prisliste dateret ${listDate}; inkl. moms, registreringsafgift og levering (4.680 kr.)${stock ? '; lagerkampagne, begrænset antal' : ''}. Aktualitet efter prislistens dato er ikke bekræftet.`, option_ids: [], valid_from: listDate, valid_until: null, source_id: sid, checked_at: now });
      add(id, 'range_wltp_km', Number(range), { context: { method: 'WLTP' } });
      add(id, 'tax_half_year_dkk', Number(tax));
    }
    if (!variants.length) throw new Error(`Nissan ${model}: ingen varianter parset`);
    if (key === 'micra') {
      const techUrl = `${N}/Nissan/nissan_europe/vehicles/micra/Micra2025/PDFTechSpecs/DK%20_Tekniske_data_m%C3%A5l_og_specifikationer.pdf`;
      const tf = join(tmpdir(), 'nissan-micra-tech.pdf');
      execFileSync('curl', ['-sL', '-m', '60', '-A', UA, '-o', tf, techUrl]);
      const tt = execFileSync('pdftotext', ['-layout', tf, '-'], { encoding: 'utf8' });
      // to kolonner: 40 kWh (standard) og 52 kWh (udvidet)
      const pairs = (label: RegExp): number[][] => {
        const line = tt.split('\n').find((l) => label.test(l));
        if (!line) return [];
        return line.split(/\s{2,}/).slice(1).map((c) => [...c.matchAll(/\d+(?:,\d+)?/g)].map((m) => Number(m[0].replace(',', '.'))));
      };
      const col = (label: RegExp, c: number, k = 0) => pairs(label)[c]?.[k];
      const tsid = 'src-nissan-micra-tekniske-data';
      const t = mk(tsid);
      for (const v of variants) {
        const c = v.battery_key === '40kwh' ? 0 : 1;
        const put = (facet: string, val: number | undefined, ctx: Record<string, any> = {}) => { if (val != null && Number.isFinite(val)) t.add(v.variant_id, facet, val, { context: ctx }); };
        put('length_mm', col(/Total længde/, c));
        put('width_mirrors_mm', col(/Samlet bredde med spejle/, c, 0));
        put('width_mm', col(/Samlet bredde med spejle/, c, 1), { note: 'Uden spejle' });
        put('height_mm', col(/Samlet højde/, c));
        put('wheelbase_mm', col(/Akselafstand/, c));
        put('turning_radius_m', col(/Mindste venderadius/, c), { note: 'Som oplyst i tekniske data' });
        put('trunk_l', col(/Bagagerumsvolumen \(liter\)/, c), { method: 'ikke angivet' });
        put('trunk_seats_down_l', col(/nedfældede/, c));
        put('seats', col(/Antal sæder/, c));
        put('tow_braked_kg', col(/Maks\. påhængsvægt \(med bremser\)/, c));
        put('ac_kw', col(/Standardopladning \(AC-lader\)/, c));
        put('dc_peak_kw', col(/Hurtigopladning \(DC-lader\)/, c));
      }
      observations.push(...t.observations);
      extraSources.push({ source_id: tsid, url: techUrl, publisher: 'Nissan Danmark', kind: 'importer_spec', reuse_status: 'link_only', verified_on: today, scope: 'Micra tekniske data, mål og specifikationer 2025: dimensioner, venderadius, bagagerum, træk, ladeeffekt.' });
    }
    writeFamily(`nissan-${key}.json`, { family: `nissan-${key}`, variants, offers, observations });
    extraSources.push({ source_id: sid, url, publisher: 'Nissan Danmark', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: `Prisliste ${model} dateret ${listDate}: pris inkl. levering, WLTP-rækkevidde, ejerafgift pr. variant.` });
  }
}

// ---------- Hyundai (katalog.hyundai.dk «Priser, udstyr og specifikationer») ----------
function hyundai() {
  const models: [string, string][] = [
    ['inster', 'Inster'], ['kona-electric', 'Kona Electric'], ['ioniq-3', 'Ioniq 3'], ['ioniq-5-my2025', 'Ioniq 5'],
    ['ioniq-6-2026', 'Ioniq 6'], ['ioniq-9', 'Ioniq 9'], ['ioniq-5-n', 'Ioniq 5 N'], ['ioniq-6-n', 'Ioniq 6 N'],
  ];
  const GRADES = /(N Line EVO|N Line|Essential|Advanced|Ultimate|Select|Trend|Prime|Cross|Style|Comfort|Premium|Plus|Exclusive|Executive|Base|N)(?![a-z])/g;
  const problems: string[] = [];
  for (const [slugName, model] of models) {
    try {
      const url = `https://katalog.hyundai.dk/NicChristiansenGruppen/Hyundai/Specifikationer/${slugName}/`;
      const html = curl(url);
      const pt = html.match(/"pageTexts":\[((?:"(?:[^"\\]|\\.)*",?)+)\]/);
      if (!pt) throw new Error('pageTexts ikke fundet');
      const pages: string[] = JSON.parse(`[${pt[1]}]`);
      const prog = pages.find((p) => /Modelprogram|Vejledende udsalgspriser/.test(p) && /Forbrug/.test(p));
      if (!prog) throw new Error('modelprogram ikke fundet');
      const head = prog.slice(prog.indexOf('Batteri og motor'), prog.indexOf('Garanti'));
      const fIdx = head.indexOf('Forbrug');
      const lead = head.slice(0, fIdx);
      const batt = [...lead.matchAll(/(\d+(?:[.,]\d+)?) kWh (\d+) hk/g)];
      const nameSeg = lead.slice(lead.lastIndexOf('hk') + 2);
      const names = [...nameSeg.matchAll(GRADES)].map((m) => m[1]);
      const rest = head.slice(fIdx);
      const cons = [...rest.matchAll(/(\d{3}) Wh pr\. km/g)].map((m) => Number(m[1]));
      const range = [...rest.matchAll(/\d g (\d{3}) km/g)].map((m) => Number(m[1]));
      const tax = [...rest.matchAll(/(\d{3}),-/g)].map((m) => Number(m[1])).filter((v) => v < 1000);
      const price = [...rest.matchAll(/(\d{3}\.\d{3}),-/g)].map((m) => num(m[1]));
      const n = batt.length;
      if (!n || ![names, cons, range, price].every((a) => a.length === n)) throw new Error(`kolonner passer ikke (${n} / ${names.length} / ${cons.length} / ${range.length} / ${price.length})`);
      const rev = prog.match(/Sidst revideret: (\d{2})-(\d{2})-(\d{4})/);
      const revised = rev ? `${rev[3]}-${rev[2]}-${rev[1]}` : null;
      const sid = `src-hyundai-${slugName}-specifikationer`;
      const { observations, add } = mk(sid);
      const variants: any[] = [], offers: any[] = [];
      for (let i = 0; i < n; i++) {
        const kwh = batt[i][1].replace(',', '.');
        const seats5 = /5-personers/.test(lead) && i === n - 1 && /5-personers\s+\S+\s+\S+\s+\d/.test(lead);
        const id = `hyundai-${slugName.replace(/-(my)?20\d\d$/, '')}-${slug(names[i])}-${kwh.replace('.', '-')}kwh-${batt[i][2]}hk${seats5 ? '-5p' : ''}`;
        if (variants.some((v) => v.variant_id === id)) continue;
        variants.push({ variant_id: id, market: 'DK', brand: 'Hyundai', model, generation: 'Nuværende', model_year: null, trim: `${names[i]} ${kwh} kWh ${batt[i][2]} hk${seats5 ? ' (5 pers.)' : ''}`, battery_key: `${kwh}kwh`, drivetrain: 'unknown', order_status: 'orderable', predecessor_id: null, status: 'active' });
        offers.push({ offer_id: `${id}-list`, variant_id: id, kind: 'list', price_dkk: price[i], delivery_dkk: 0, conditions: `Vejledende pris inkl. leveringsomkostninger, ekskl. metallak. Prisliste sidst revideret ${revised ?? 'ukendt dato'}.`, option_ids: [], valid_from: revised, valid_until: null, source_id: sid, checked_at: now });
        add(id, 'range_wltp_km', range[i], { context: { method: 'WLTP', note: 'Beregnet med standardfælge' } });
        add(id, 'consumption_mixed', cons[i] / 10, { context: { method: 'WLTP', note: 'Wh/km omregnet; regnes som målt ved stik' } });
        add(id, 'tax_half_year_dkk', tax[i]);
        if (seats5) add(id, 'seats', 5);
      }
      // Dimensioner: kun hvor tilknytning til kolonner er entydig
      const tech = pages.find((p) => /Tekniske specifikationer/.test(p) && /Dimensioner/.test(p));
      if (tech) {
        const tuples = [...tech.matchAll(/(\d\.\d{3})\/(\d\.\d{3})\/(\d\.\d{3})\/(\d\.\d{3})/g)].map((m) => m.slice(1).map((x) => num(x)));
        const colSeg = tech.slice(tech.indexOf('Maks. ydelse'), tech.indexOf('Ladetider'));
        const cols = [...colSeg.matchAll(/(\d+(?:[.,]\d+)?) kWh(?: \(?(N Line|Cross)\)?)? (\d+) hk/g)].map((m) => ({ kwh: m[1].replace(',', '.'), special: m[2] ?? null }));
        const specialCols = cols.filter((c) => c.special).length;
        const ok = tuples.length === cols.length || (tuples.length === 2 && specialCols === 1 && cols[cols.length - 1].special);
        if (ok) {
          const dimFor = (ci: number) => (tuples.length === cols.length ? tuples[ci] : cols[ci].special ? tuples[1] : tuples[0]);
          for (const v of variants) {
            const kwh = v.battery_key.replace('kwh', '');
            const special = /Cross|N Line/.test(v.trim) ? v.trim.match(/Cross|N Line/)![0] : null;
            const ci = cols.findIndex((c) => (special ? c.special === special && c.kwh === kwh : !c.special && c.kwh === kwh));
            const d = ci >= 0 ? dimFor(ci) : null;
            if (!d) continue;
            add(v.variant_id, 'length_mm', d[0], { context: { source_text: 'Længde/bredde/højde/akselafstand' } });
            add(v.variant_id, 'width_mm', d[1], { context: { note: 'Bredde; spejlstatus ikke angivet i kilden' } });
            add(v.variant_id, 'height_mm', d[2]);
            add(v.variant_id, 'wheelbase_mm', d[3]);
          }
        } else problems.push(`${model}: dimensioner springet over (${tuples.length} mål / ${cols.length} kolonner)`);
      }
      writeFamily(`hyundai-${slugName.replace(/-(my)?20\d\d$/, '')}.json`, { family: `hyundai-${slugName}`, variants, offers, observations });
      extraSources.push({ source_id: sid, url, publisher: 'Hyundai Danmark (Nic. Christiansen Gruppen)', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: `Priser, udstyr og specifikationer ${model} (revideret ${revised ?? '?'}): pris inkl. levering, rækkevidde, forbrug, ejerafgift, mål.` });
    } catch (e) {
      problems.push(`${model}: ${(e as Error).message}`);
    }
  }
  problems.forEach((p) => console.warn(`  ! Hyundai ${p}`));
}

// ---------- Kørsel: hver importør er uafhængig; fejl i én stopper ikke de andre ----------
const importers: Record<string, () => unknown> = { vw, toyota, xpeng, leapmotor, renault, ford, cupra, nissan, hyundai };
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',').filter(Boolean) ?? Object.keys(importers);
const failures: string[] = [];
const ran = new Set<string>();
let vwListDate = '';
for (const name of only) {
  if (!importers[name]) {
    console.error(`Ukendt importør «${name}». Mulige: ${Object.keys(importers).join(', ')}`);
    process.exit(2);
  }
  try {
    const r = importers[name]();
    if (name === 'vw') vwListDate = r as string;
    ran.add(name);
  } catch (e) {
    failures.push(`${name}: ${(e as Error).message}`);
    console.error(`✗ ${name}: ${(e as Error).message}`);
  }
}

// Kilder: opdatér kun poster for importører der kørte; bevar øvrige
const srcPath = join(root, 'data/sources.json');
const fresh: any[] = [];
if (ran.has('vw')) fresh.push({ source_id: 'src-vw-id3-neo-prisliste', url: 'https://www.volkswagen.dk/app/da/prisliste/id3-neo/', publisher: 'Volkswagen Danmark (Skandinavisk Motor Co.)', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: `Prisliste ID.3 Neo, udskrevet pr. ${vwListDate}: pris, rækkevidde, forbrug, ladeeffekter, ladetid, batteri, ejerafgift.` });
if (ran.has('xpeng')) fresh.push({ source_id: 'src-xpeng-g6-prisliste', url: 'https://s-cdn.xpeng.com/commoncms/prod/2025-12-05/4567c77317fb4f9bb6ded77c08ab7be2.pdf', publisher: 'Xpeng Danmark', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: 'Prisliste-PDF for G6 (publiceret 2025-12-05): frapriser, WLTP, ladeeffekt, trækvægt, længde, højde, forbrug, ejerafgift. Nyere prisliste kan findes.' });
if (ran.has('leapmotor')) for (const m of ['b03x', 'b05', 'b10']) fresh.push({ source_id: `src-leapmotor-${m}`, url: `https://leapmotor.dk/modeller/${m}/`, publisher: 'Leapmotor Danmark (Wismo Group)', kind: 'importer_spec', reuse_status: 'link_only', verified_on: today, scope: `Modelside ${m.toUpperCase()}: fra-priser, rækkevidde, forbrug, ejerafgift pr. udstyrsniveau.` });
if (ran.has('toyota')) fresh.push({ source_id: 'src-toyota-bz4x-priser', url: 'https://www.toyota.dk/nye-biler/bz4x/priser', publisher: 'Toyota Danmark', kind: 'importer_price_list', reuse_status: 'link_only', verified_on: today, scope: 'bZ4X priser og WLTP-data pr. udstyrsniveau og motor; trækkrog som tilvalg.' });
if (ran.has('renault')) fresh.push(...renaultSources);
for (const k of ['ford', 'cupra', 'nissan', 'hyundai']) if (ran.has(k)) fresh.push(...extraSources.filter((x) => x.source_id.startsWith(`src-${k}-`)));
const prev: any[] = existsSync(srcPath) ? JSON.parse(readFileSync(srcPath, 'utf8')) : [];
const byId = new Map(prev.map((x) => [x.source_id, x]));
for (const f of fresh) {
  const old = byId.get(f.source_id);
  const same = old && JSON.stringify({ ...old, verified_on: '' }) === JSON.stringify({ ...f, verified_on: '' });
  if (!same) byId.set(f.source_id, f);
}
const merged = [...byId.values()].sort((a, b) => a.source_id.localeCompare(b.source_id));
if (JSON.stringify(merged) !== JSON.stringify(prev)) writeFileSync(srcPath, JSON.stringify(merged, null, 2) + '\n');
if (failures.length) {
  console.error(`\n${failures.length} importør(er) fejlede:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
