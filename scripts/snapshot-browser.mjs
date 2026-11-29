#!/usr/bin/env node
// Henter gengivne sider (efter JavaScript) fra de danske importørsider, som ikke kan læses som almindelig HTML.
// Gemmer sidetekst + JSON-svar (XHR) i snapshots/<mærke>/ så parsere kan skrives ud fra rigtigt indhold.
// Kør:  node scripts/snapshot-browser.mjs [--brand=kia,skoda] [--out=snapshots] [--max-pages=12] [--concurrency=4] [--headed] [--chromium=/sti/til/chrome] [--verbose]
// Kræver:  npm i  og  npx playwright install chromium
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const out = arg('out', 'snapshots');
const maxPages = Number(arg('max-pages', '12'));
const concurrency = Number(arg('concurrency', '4')); // antal mærker samtidig
const pageConcurrency = 3; // sider samtidig inden for ét mærke
const verbose = process.argv.includes('--verbose');
const headed = process.argv.includes('--headed');

// start = indgangssider; follow = links (samme domæne) der følges ét niveau ned
const MODEL = /(modeller?|models?|biler|cars?|priser?|prisliste|specifikation|elbil|electric|\/(ev\d|id\.?\d?|enyaq|elroq|born|tavascan|ioniq|kona|inster|atto|dolphin|seal|mg4|mg5|zs|cyberster|polestar|model[3sxy]|e-?208|e-?3008|e-?c[34]|500e|grande|corsa|mokka|frontera)\b)/i;
const BRANDS = {
  kia: { start: ['https://www.kia.com/dk/modeller/ev3/specifikationer/', 'https://www.kia.com/dk/modeller/ev4/specifikationer/', 'https://www.kia.com/dk/modeller/ev5/specifikationer/', 'https://www.kia.com/dk/modeller/ev6/specifikationer/', 'https://www.kia.com/dk/modeller/ev9/specifikationer/', 'https://www.kia.com/dk/modeller/ev2/specifikationer/', 'https://www.kia.com/dk/priser-og-brochurer/'], follow: /kia\.com\/dk\/modeller\/.*(specifikationer|priser)/i },
  skoda: { start: ['https://www.skoda.dk/modeller/elroq', 'https://www.skoda.dk/modeller/enyaq', 'https://www.skoda.dk/modeller/epiq'], follow: /skoda\.dk\/modeller\/(elroq|enyaq|epiq|peaq)/i },
  hyundai: { start: ['https://www.hyundai.dk/'], follow: MODEL },
  byd: { start: ['https://www.byd.com/dk', 'https://www.byd.com/eu/electric-cars/atto3', 'https://www.byd.com/eu/electric-cars/dolphin-surf', 'https://www.byd.com/eu/electric-cars/atto2', 'https://www.byd.com/eu/electric-cars/seal', 'https://www.byd.com/eu/electric-cars/sealion7'], follow: /byd\.com\/(dk|eu)\/.*(car|bil|price|pris)/i },
  mg: { start: ['https://www.mgmotors.dk/'], follow: MODEL },
  seat: { start: ['https://www.seat.dk/'], follow: MODEL },
  polestar: { start: ['https://www.polestar.com/dk/', 'https://www.polestar.com/dk/polestar-2/', 'https://www.polestar.com/dk/polestar-3/', 'https://www.polestar.com/dk/polestar-4/', 'https://www.polestar.com/dk/polestar-5/'], follow: /polestar\.com\/dk\/(polestar|prices|priser|specs)/i },
  tesla: { start: ['https://www.tesla.com/da_dk/modely', 'https://www.tesla.com/da_dk/model3'], follow: /tesla\.com\/da_dk\/(model|design|specs)/i },
  peugeot: { start: ['https://www.peugeot.dk/'], follow: MODEL },
  citroen: { start: ['https://www.citroen.dk/'], follow: MODEL },
  fiat: { start: ['https://www.fiat.dk/'], follow: MODEL },
  opel: { start: ['https://www.opel.dk/'], follow: MODEL },
  zeekr: { start: ['https://www.zeekr.dk/'], follow: MODEL },
  omoda: { start: ['https://www.omoda.dk/', 'https://www.jaecoo.dk/'], follow: MODEL },
  nio: { start: ['https://www.nio.com/dk'], follow: MODEL },
  xpeng: { start: ['https://www.xpeng.com/dk', 'https://www.xpeng.com/dk/g6', 'https://www.xpeng.com/dk/g9', 'https://www.xpeng.com/dk/p7'], follow: /xpeng\.com\/dk\// },
  smart: { start: ['https://www.smart.com/dk/da'], follow: MODEL },
  volvo: { start: ['https://www.volvocars.com/dk/cars/'], follow: /volvocars\.com\/dk\/(cars|build|l\/)/i },
  bmw: { start: ['https://www.bmw.dk/da/all-models/bmw-i.html'], follow: MODEL },
  mercedes: { start: ['https://www.mercedes-benz.dk/passengercars/models.html'], follow: MODEL },
  audi: { start: ['https://www.audi.dk/dk/web/da/modeller.html'], follow: MODEL },
  dacia: { start: ['https://www.dacia.dk/'], follow: MODEL },
  mini: { start: ['https://www.mini.dk/da_DK/home/models.html'], follow: MODEL },
  lexus: { start: ['https://www.lexus.dk/'], follow: MODEL },
  mazda: { start: ['https://www.mazda.dk/'], follow: MODEL },
  honda: { start: ['https://www.honda.dk/cars.html'], follow: MODEL },
  lynkco: { start: ['https://www.lynkco.com/da-dk'], follow: MODEL },
  tesla_prices: { start: ['https://www.tesla.com/da_dk/support/european-union-int-vehicle-pricing'], follow: /^$/ },
};

const slug = (s) => s.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 90);
const norm = (u) => { try { const x = new URL(u); x.hash = ''; x.search = ''; return x.href.replace(/\/$/, ''); } catch { return u; } };
const wanted = (arg('brand', '') || Object.keys(BRANDS).join(',')).split(',').filter(Boolean);
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
// Ting der gør siderne langsomme men ikke indeholder data
const BLOCK_TYPES = new Set(['image', 'media', 'font']);
const BLOCK_HOSTS = /(googletagmanager|google-analytics|doubleclick|facebook|fbcdn|clarity\.ms|hotjar|cookieinformation|cookiebot|onetrust|cloudflareinsights|applicationinsights|monitor\.azure|exponea|my\.site\.com|salesforce|tiktok|linkedin|snapchat|adobedtm|omtrdc|criteo|youtube|vimeo|flowplayer|cloudflarestream|trustpilot|usercentrics|hubspot|intercom|zendesk|bing\.com|twitter)/i;
const executablePath = arg('chromium', process.env.CHROMIUM_PATH || undefined); // valgfri: egen Chrome/Chromium
const browser = await chromium.launch({ headless: !headed, args: ['--log-level=3', '--disable-logging', '--mute-audio'], ...(executablePath ? { executablePath } : {}) });

// Vent til sidens tekst er holdt op med at ændre sig (i stedet for «networkidle», som aldrig indtræffer på sider med trackere)
async function settle(page, maxMs = 9000) {
  const start = Date.now();
  let last = -1, stable = 0;
  while (Date.now() - start < maxMs) {
    const len = await page.evaluate(() => document.body?.innerText.length ?? 0).catch(() => 0);
    if (len > 300 && len === last) { if (++stable >= 2) return; } else stable = 0;
    last = len;
    await page.waitForTimeout(500);
  }
}

async function snapshotPage(ctx, brand, cfg, dir, url, idx) {
  const page = await ctx.newPage();
  const json = [];
  page.on('response', async (r) => {
    try {
      if (!/json/i.test(r.headers()['content-type'] || '') || BLOCK_HOSTS.test(r.url())) return;
      const body = await r.text();
      if (body.length < 200 || body.length > 3_000_000) return;
      if (/pris|price|kwh|range|r[æa]kkevidde|specif|length|width|height|variant|trim|grade/i.test(body)) json.push({ url: r.url(), status: r.status(), body });
    } catch { /* ignorér */ }
  });
  let note = '';
  try {
    try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25_000 }); }
    catch (e) { note = ' (timeout – gemmer det der nåede at indlæse)'; }
    for (const label of [/^(accept(er)?|tillad|godkend)( alle)?( cookies)?$/i, /accept all/i]) {
      const b = page.getByRole('button', { name: label }).first();
      if (await b.count().catch(() => 0)) { await b.click({ timeout: 1500 }).catch(() => {}); break; }
    }
    await settle(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
    await page.waitForTimeout(600);
    const text = (await page.evaluate(() => document.body.innerText)).replace(/\n{3,}/g, '\n\n');
    if (text.length < 200) throw new Error(`næsten tom side (${text.length} tegn)${note}`);
    const base = `${String(idx).padStart(2, '0')}-${slug(url)}`;
    const stamp = new Date().toISOString();
    writeFileSync(join(dir, `${base}.txt`), `URL: ${url}\nDATO: ${stamp}\n\n${text}`);
    const html = await page.evaluate(() => {
      const c = document.documentElement.cloneNode(true);
      c.querySelectorAll('script,style,svg,noscript,link,meta,iframe,video,picture source').forEach((e) => e.remove());
      c.querySelectorAll('*').forEach((e) => { for (const a of [...e.attributes]) if (!/^(href|alt|title|aria-label|data-(price|name|model|variant|trim|range|kwh|label))$/i.test(a.name)) e.removeAttribute(a.name); });
      return c.outerHTML.replace(/\s{2,}/g, ' ');
    });
    writeFileSync(join(dir, `${base}.html`), `<!-- URL: ${url} DATO: ${stamp} -->\n${html.slice(0, 3_000_000)}`);
    if (json.length) writeFileSync(join(dir, `${base}.json`), JSON.stringify(json, null, 1));
    const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href));
    console.log(`✓ ${brand} ${url} (${text.length} tegn, ${json.length} JSON)${note}`);
    return { ok: true, links };
  } catch (e) {
    console.warn(`✗ ${brand} ${url}: ${String(e.message).split('\n')[0].slice(0, 110)}`);
    return { ok: false, links: [], error: String(e.message).split('\n')[0] };
  } finally {
    await page.close().catch(() => {});
  }
}

async function runBrand(brand) {
  const cfg = BRANDS[brand];
  if (!cfg) { console.error(`Ukendt mærke ${brand}. Mulige: ${Object.keys(BRANDS).join(', ')}`); return []; }
  const dir = join(out, brand);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ userAgent: UA, locale: 'da-DK', viewport: { width: 1366, height: 900 } });
  await ctx.route('**/*', (route) => {
    const r = route.request();
    return BLOCK_TYPES.has(r.resourceType()) || BLOCK_HOSTS.test(r.url()) ? route.abort() : route.continue();
  });
  const seen = new Set();
  const queue = [];
  const enqueue = (u) => { const k = norm(u); if (!seen.has(k)) { seen.add(k); queue.push(u); } };
  cfg.start.forEach(enqueue);
  const results = [];
  let started = 0;
  const worker = async () => {
    while (queue.length && started < maxPages) {
      const url = queue.shift();
      const idx = ++started;
      const r = await snapshotPage(ctx, brand, cfg, dir, url, idx);
      results.push({ brand, url, status: r.ok ? 'ok' : r.error });
      for (const l of r.links) {
        try {
          if (new URL(l).host === new URL(url).host && cfg.follow.test(l) && !/\.(pdf|jpe?g|png|zip|svg)$/i.test(l)) enqueue(l);
        } catch { /* ugyldig URL */ }
      }
      // lad andre arbejdere hente nye links, der netop er opdaget
      if (!queue.length) await new Promise((res) => setTimeout(res, 150));
    }
  };
  await Promise.all(Array.from({ length: pageConcurrency }, worker));
  await ctx.close();
  return results;
}

const t0 = Date.now();
const summary = [];
const pending = [...wanted];
await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, async () => {
  while (pending.length) summary.push(...(await runBrand(pending.shift())));
}));
await browser.close();
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.json'), JSON.stringify(summary, null, 1));
console.log(`\nFærdig på ${Math.round((Date.now() - t0) / 1000)} s. Gemt i ${out}/ – ${summary.filter((x) => x.status === 'ok').length} sider ok, ${summary.filter((x) => x.status !== 'ok').length} fejlede.`);
