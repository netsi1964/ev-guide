#!/usr/bin/env node
// Henter gengivne sider (efter JavaScript) fra de danske importørsider, som ikke kan læses som almindelig HTML.
// Gemmer sidetekst + JSON-svar (XHR) i snapshots/<mærke>/ så parsere kan skrives ud fra rigtigt indhold.
// Kør:  node scripts/snapshot-browser.mjs [--brand=kia,skoda] [--out=snapshots] [--max-pages=15] [--headed] [--chromium=/sti/til/chrome]
// Kræver:  npm i  og  npx playwright install chromium
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const out = arg('out', 'snapshots');
const maxPages = Number(arg('max-pages', '15'));
const headed = process.argv.includes('--headed');

// start = indgangssider; follow = links (samme domæne) der følges ét niveau ned
const MODEL = /(modeller?|models?|biler|cars?|priser?|prisliste|specifikation|elbil|electric|\/(ev\d|id\.?\d?|enyaq|elroq|born|tavascan|ioniq|kona|inster|atto|dolphin|seal|mg4|mg5|zs|cyberster|polestar|model[3sxy]|e-?208|e-?3008|e-?c[34]|500e|grande|corsa|mokka|frontera)\b)/i;
const BRANDS = {
  kia: { start: ['https://www.kia.com/dk/modeller/ev3/specifikationer/', 'https://www.kia.com/dk/modeller/ev4/specifikationer/', 'https://www.kia.com/dk/modeller/ev5/specifikationer/', 'https://www.kia.com/dk/modeller/ev6/specifikationer/', 'https://www.kia.com/dk/modeller/ev9/specifikationer/', 'https://www.kia.com/dk/modeller/ev2/specifikationer/', 'https://www.kia.com/dk/priser-og-brochurer/'], follow: /kia\.com\/dk\/modeller\/.*(specifikationer|priser)/i },
  skoda: { start: ['https://www.skoda.dk/modeller/elroq', 'https://www.skoda.dk/modeller/enyaq', 'https://www.skoda.dk/modeller/epiq'], follow: /skoda\.dk\/(modeller|priser|prisliste)/i },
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
const wanted = (arg('brand', '') || Object.keys(BRANDS).join(',')).split(',').filter(Boolean);
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const executablePath = arg('chromium', process.env.CHROMIUM_PATH || undefined); // valgfri: egen Chrome/Chromium
const browser = await chromium.launch({ headless: !headed, ...(executablePath ? { executablePath } : {}) });
const summary = [];
for (const brand of wanted) {
  const cfg = BRANDS[brand];
  if (!cfg) { console.error(`Ukendt mærke ${brand}. Mulige: ${Object.keys(BRANDS).join(', ')}`); continue; }
  const dir = join(out, brand);
  mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ userAgent: UA, locale: 'da-DK', viewport: { width: 1366, height: 900 } });
  const seen = new Set();
  const queue = [...cfg.start];
  let n = 0;
  while (queue.length && n < maxPages) {
    const url = queue.shift();
    if (seen.has(url)) continue;
    seen.add(url);
    const page = await ctx.newPage();
    const json = [];
    page.on('response', async (r) => {
      try {
        if (!/json/i.test(r.headers()['content-type'] || '')) return;
        const body = await r.text();
        if (body.length < 200 || body.length > 3_000_000) return;
        if (/pris|price|kwh|range|r[æa]kkevidde|specif|length|width|height|variant|trim|grade/i.test(body)) json.push({ url: r.url(), status: r.status(), body });
      } catch { /* ignorér */ }
    });
    let status = 'ok';
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 });
      for (const label of [/^(accept(er)?|tillad|godkend)( alle)?( cookies)?$/i, /accept all/i, /^ok$/i]) {
        const b = page.getByRole('button', { name: label }).first();
        if (await b.count().catch(() => 0)) { await b.click({ timeout: 2000 }).catch(() => {}); break; }
      }
      await page.waitForTimeout(3000);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
      await page.waitForTimeout(1500);
      const text = (await page.evaluate(() => document.body.innerText)).replace(/\n{3,}/g, '\n\n');
      const base = `${String(n + 1).padStart(2, '0')}-${slug(url)}`;
      writeFileSync(join(dir, `${base}.txt`), `URL: ${url}\nDATO: ${new Date().toISOString()}\n\n${text}`);
      // Renset gengivet HTML (uden script/style/svg) til udtræk med Claude Code
      const html = await page.evaluate(() => {
        const c = document.documentElement.cloneNode(true);
        c.querySelectorAll('script,style,svg,noscript,link,meta,iframe,video,picture source').forEach((e) => e.remove());
        c.querySelectorAll('*').forEach((e) => { for (const a of [...e.attributes]) if (!/^(href|alt|title|aria-label|data-(price|name|model|variant|trim|range|kwh|label))$/i.test(a.name)) e.removeAttribute(a.name); });
        return c.outerHTML.replace(/\s{2,}/g, ' ');
      });
      writeFileSync(join(dir, `${base}.html`), `<!-- URL: ${url} DATO: ${new Date().toISOString()} -->\n${html.slice(0, 3_000_000)}`);
      if (json.length) writeFileSync(join(dir, `${base}.json`), JSON.stringify(json, null, 1));
      const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.href));
      for (const l of links) {
        const clean = l.split('#')[0];
        if (!seen.has(clean) && new URL(clean).host === new URL(url).host && cfg.follow.test(clean) && !/\.(pdf|jpg|png|zip)$/i.test(clean)) queue.push(clean);
      }
      n++;
      console.log(`✓ ${brand} ${url} (${text.length} tegn, ${json.length} JSON)`);
    } catch (e) {
      status = e.message.slice(0, 100);
      console.warn(`✗ ${brand} ${url}: ${status}`);
    }
    summary.push({ brand, url, status });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.json'), JSON.stringify(summary, null, 1));
console.log(`\nFærdig. Gemt i ${out}/ – ${summary.filter((s) => s.status === 'ok').length} sider.`);
