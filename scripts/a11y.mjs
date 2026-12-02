// Tilgængelighedstjek med axe-core på appens sider i lyst og mørkt tema (WCAG 2.2 A/AA).
//   npm run a11y            – starter selv Vite på en ledig port
//   A11Y_URL=http://localhost:5173 npm run a11y   – bruger en kørende server
// Afslutter med kode 1, hvis der er fund, og skriver hvert fund med side, tema, regel og element.
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import catalog from '../src/generated/catalog.json' with { type: 'json' };
import pkg from '../package.json' with { type: 'json' };

const port = 5199;
let server;
let base = process.env.A11Y_URL;
if (!base) {
  base = `http://localhost:${port}`;
  server = spawn('npx', ['vite', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      await fetch(base);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
}

const variant = catalog.variants.find((v) => catalog.videos?.some((x) => x.model_key && v.variant_id.startsWith(x.model_key)))?.variant_id ?? catalog.variants[0].variant_id;
const compare = catalog.variants.slice(0, 2).map((v) => v.variant_id);
const pages = [
  { name: 'Forside', path: '/' },
  { name: 'Find min bil', path: '/find' },
  { name: 'Udforsk', path: '/explore?soft_awd=1&ukendt=1' },
  { name: 'Inspiration', path: '/inspiration' },
  { name: 'Sammenlign', path: '/compare', compare: true },
  { name: 'Dækning og kilder', path: '/about' },
  { name: 'Tilføj data', path: '/data' },
  { name: 'Versionshistorik', path: '/versioner' },
  { name: 'Bilside', path: `/variant/${variant}` },
  { name: 'Bilside, videofane', path: `/variant/${variant}`, click: { role: 'tab', name: /Videoer/ } },
  { name: 'Udforsk, sortering åben', path: '/explore', click: { role: 'combobox', name: /Sortér/ } },
  { name: 'Find min bil, alle trin', path: '/find', steps: true },
  { name: 'Nyt i version', path: '/', whatsNew: true },
  { name: 'Ansvarsfraskrivelse', path: '/', disclaimer: true },
];

// Kører i browseren. Returnerer tekstelementer med for lav kontrast (WCAG AA).
function contrastScan(root = document.body) {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (m) { const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [r, g, b, a]; }
    const o = c.match(/oklch\(([^)]+)\)/) || c.match(/oklab\(([^)]+)\)/) || c.match(/color\(/);
    if (o) { const cv = document.createElement('canvas').getContext('2d'); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }
    return [0, 0, 0, 0];
  };
  const over = (top, bot) => { const a = top[3] + bot[3] * (1 - top[3]); if (!a) return [0, 0, 0, 0]; return [0, 1, 2].map((i) => (top[i] * top[3] + bot[i] * bot[3] * (1 - top[3])) / a).concat(a); };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none' && /url\(|gradient/.test(cs.backgroundImage)) return null; // foto eller gradient bag – kan ikke afgøres
      const c = parse(cs.backgroundColor);
      if (c[3] > 0) layers.push(c);
      if (c[3] >= 1) break;
    }
    let bg = [255, 255, 255, 1];
    for (const l of layers.reverse()) bg = over(l, bg);
    return bg;
  };
  const out = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || cs.visibility === 'hidden' || el.closest('[hidden],[aria-hidden="true"],.sr-only,[inert]') || el.closest('button:disabled,[aria-disabled="true"],[data-disabled]')) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) op *= Number(getComputedStyle(e).opacity);
    if (op < 0.1) continue;
    const bg = bgOf(el);
    if (!bg) continue;
    const fgRaw = parse(cs.color); const fg = over([fgRaw[0], fgRaw[1], fgRaw[2], fgRaw[3] * op], bg);
    const size = parseFloat(cs.fontSize); const bold = Number(cs.fontWeight) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    const v = ratio(fg, bg);
    if (v < need) {
      const sel = el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 4).join('.') : '');
      const hex = (c) => '#' + c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
      out.push({ sel, text: n.textContent.trim().slice(0, 60), ratio: v.toFixed(2), need, fg: hex(fg), bg: hex(bg) });
    }
  }
  return out;
}

const browser = await chromium.launch();
const findings = [];
const review = [];
for (const theme of ['light', 'dark']) {
  for (const pg of pages) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: theme });
    const page = await ctx.newPage();
    await page.addInitScript(`window.__scan = ${contrastScan.toString()}`);
    await page.addInitScript(
      ({ theme, pg, compare, version }) => {
        localStorage.setItem('elbil-guide:theme', theme);
        if (!pg.disclaimer) localStorage.setItem('elbil-guide:disclaimer-accepted:v1', '1');
        if (!pg.whatsNew) localStorage.setItem('elbil-guide:seen-version', version);
        if (pg.compare) localStorage.setItem('elbil-guide:compare', JSON.stringify(compare));
      },
      { theme, pg, compare, version: pkg.version },
    );
    await page.goto(base + pg.path);
    await page.waitForTimeout(pg.whatsNew ? 2600 : 900); // «Nyt i version» venter 1,5 s og animerer ind
    if (pg.click) {
      await page.getByRole(pg.click.role, { name: pg.click.name }).click();
      await page.waitForTimeout(400);
    }
    const add = (name, rule, list) => {
      for (const l of list) findings.push({ page: name, theme, rule, impact: 'serious', target: l.sel, html: l.text, msg: `${l.ratio}:1 (kræver ${l.need}:1) – tekst ${l.fg} på ${l.bg}` });
    };
    if (pg.steps) {
      // Gå gennem alle trin i guiden og tjek hvert trin.
      for (let i = 0; i < 9; i++) {
        if (i) add(`${pg.name} (trin ${i + 1})`, 'kontrast (eget tjek)', await page.evaluate(() => window.__scan()));
        const next = page.getByRole('button', { name: /Næste|Se resultat|Se mit resultat|Vis resultat/ }).first();
        if (!(await next.count()) || (await next.isDisabled())) break;
        await next.click();
        await page.waitForTimeout(400);
      }
    }
    // Hover over hvert link og hver knap og mål kun dét element: fanger lys tekst på lys hover-baggrund.
    for (const el of (await page.locator('main a:visible, main button:visible, header a:visible, header button:visible, [role="option"]:visible').all()).slice(0, 80)) {
      try {
        await el.hover({ timeout: 300 });
        await page.waitForTimeout(60);
        add(pg.name, 'kontrast ved hover (eget tjek)', await el.evaluate((n) => window.__scan(n)));
      } catch {
        /* elementet forsvandt eller er dækket */
      }
    }
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    for (const v of res.violations)
      for (const n of v.nodes)
        findings.push({ page: pg.name, theme, rule: v.id, impact: v.impact, target: n.target.join(' '), html: n.html.slice(0, 140), msg: n.failureSummary?.split('\n').slice(1, 2).join(' ').trim() });
    // Eget kontrasttjek: tekstfarve lagt oven på alle baggrunde bag elementet (også halvgennemsigtige). Fanger
    // tilfælde, axe opgiver, fx tekst i kort med et foto eller på farvede, gennemsigtige flader.
    const low = await page.evaluate(() => window.__scan());
    for (const l of low) findings.push({ page: pg.name, theme, rule: 'kontrast (eget tjek)', impact: 'serious', target: l.sel, html: l.text, msg: `${l.ratio}:1 (kræver ${l.need}:1) – tekst ${l.fg} på ${l.bg}` });
    // Kontrast, axe ikke kan afgøre (gennemsigtige farver, overlap): skrives som «tjek selv», men fejler ikke kørslen.
    for (const v of res.incomplete.filter((v) => v.id === 'color-contrast'))
      for (const n of v.nodes) review.push({ page: pg.name, theme, target: n.target.join(' '), html: n.html.slice(0, 120), msg: n.any?.[0]?.message ?? '' });
    await ctx.close();
  }
}
await browser.close();
server?.kill();

const byRule = new Map();
for (const f of findings) byRule.set(f.rule, [...(byRule.get(f.rule) ?? []), f]);
for (const [rule, fs] of byRule) {
  console.log(`\n## ${rule} (${fs.length})`);
  for (const f of fs.slice(0, 40)) console.log(`- [${f.theme}] ${f.page}: ${f.target}\n    ${f.html}\n    ${f.msg ?? ''}`);
  if (fs.length > 40) console.log(`  … og ${fs.length - 40} mere`);
}
if (process.env.A11Y_REVIEW) {
  console.log(`\n## Kontrast at tjekke selv (${review.length})`);
  for (const r of review) console.log(`- [${r.theme}] ${r.page}: ${r.target}\n    ${r.html}\n    ${r.msg}`);
}
console.log(`\n${findings.length ? `${findings.length} fund` : 'Ingen fund'} på ${pages.length} sider × 2 temaer.`);
process.exit(findings.length ? 1 : 0);
