#!/usr/bin/env node
// Starter Claude Code (claude -p) lokalt og lader den udtrække katalogdata fra snapshots/ efter prompts/extract-snapshots.md.
//   npm run extract                 → alle mærker i snapshots/ med brugbart indhold
//   npm run extract -- kia skoda    → udvalgte mærker (ét Claude-kald pr. mærke)
//   npm run extract -- --list       → vis mærker og hvor meget indhold de har
//   npm run extract -- --changes    → kør kun for mærker hvis snapshots er nye/ændret siden sidste udtræk
//   npm run extract -- --diff       → vis hvad der er ændret i data/ siden sidste commit (nye/ændrede/fjernede varianter)
// Viser løbende hvad Claude læser og skriver, så du kan se at den arbejder.
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';


// ---- --diff: læsbar oversigt over hvad der er ændret i data/ siden sidste commit (kalder ikke Claude) ----
if (process.argv.includes('--diff')) {
  const git = (a) => spawnSync('git', a, { encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 64 * 1024 * 1024 });
  const tracked = git(['diff', '--name-only', 'HEAD', '--', 'data']).stdout.split('\n').filter(Boolean);
  const untracked = git(['ls-files', '--others', '--exclude-standard', '--', 'data']).stdout.split('\n').filter(Boolean);
  const files = [...new Set([...tracked, ...untracked])].filter((f) => f.endsWith('.json'));
  if (!files.length) { console.log('Ingen ændringer i data/ siden sidste commit.'); process.exit(0); }
  const old = (f) => { const r = git(['show', `HEAD:${f}`]); return r.status === 0 ? JSON.parse(r.stdout) : null; };
  const kr = (n) => `${Number(n).toLocaleString('da-DK')} kr.`;
  let nv = 0, rv = 0, cv = 0;
  for (const f of files) {
    let cur;
    try { cur = JSON.parse(readFileSync(f, 'utf8')); } catch { console.log(`⚠ ${f}: ugyldig JSON`); continue; }
    const prev = old(f);
    if (f.includes('/families/')) {
      const pv = new Map((prev?.variants ?? []).map((v) => [v.variant_id, v]));
      const cvm = new Map(cur.variants.map((v) => [v.variant_id, v]));
      const price = (d, id) => d?.offers?.filter((o) => o.variant_id === id).map((o) => o.price_dkk).sort((a, b) => a - b)[0];
      const obsN = (d, id) => d?.observations?.filter((o) => o.variant_id === id && o.value !== null).length ?? 0;
      const get = (d, id, fa) => d?.observations?.find((o) => o.variant_id === id && o.facet_id === fa)?.value;
      const lines = [];
      for (const [id, v] of cvm) {
        if (!pv.has(id)) { lines.push(`  + ${v.brand} ${v.model} ${v.trim}  ${price(cur, id) ? kr(price(cur, id)) : 'ingen pris'} · ${get(cur, id, 'range_wltp_km') ?? '?'} km · ${obsN(cur, id)} værdier`); nv++; }
        else {
          const d = [];
          if (price(prev, id) !== price(cur, id)) d.push(`pris ${price(prev, id) ? kr(price(prev, id)) : '–'} → ${price(cur, id) ? kr(price(cur, id)) : '–'}`);
          if (obsN(prev, id) !== obsN(cur, id)) d.push(`værdier ${obsN(prev, id)} → ${obsN(cur, id)}`);
          for (const fa of ['range_wltp_km', 'length_mm', 'height_mm', 'turning_radius_m']) if (get(prev, id, fa) !== get(cur, id, fa)) d.push(`${fa} ${get(prev, id, fa) ?? '–'} → ${get(cur, id, fa) ?? '–'}`);
          if (d.length) { lines.push(`  ~ ${v.brand} ${v.model} ${v.trim}: ${d.join('; ')}`); cv++; }
        }
      }
      for (const [id, v] of pv) if (!cvm.has(id)) { lines.push(`  − ${v.brand} ${v.model} ${v.trim} (fjernet)`); rv++; }
      if (lines.length || !prev) console.log(`\n${prev ? '✎' : '★ ny'} ${f}`), lines.forEach((l) => console.log(l));
    } else if (f.endsWith('sources.json')) {
      const ids = new Set((prev ?? []).map((x) => x.source_id));
      const added = cur.filter((x) => !ids.has(x.source_id));
      if (added.length) console.log(`\n✎ ${f}: ${added.length} nye kilder\n${added.map((x) => `  + ${x.source_id}  ${x.url}`).join('\n')}`);
    } else if (f.endsWith('facets.json')) {
      const ids = new Set((prev ?? []).map((x) => x.facet_id));
      const added = cur.filter((x) => !ids.has(x.facet_id));
      if (added.length) console.log(`\n✎ ${f}: nye facetter: ${added.map((x) => x.facet_id).join(', ')}`);
    } else if (f.endsWith('coverage.json')) {
      console.log(`\n✎ ${f}: mærker: ${cur.brands_reviewed.join(', ')}`);
    }
  }
  console.log(`\nI alt: ${nv} nye varianter, ${cv} ændrede, ${rv} fjernede.  (Detaljer: git diff data)`);
  console.log(`Næste: npm run validate && npm test, derefter commit.`);
  process.exit(0);
}

if (!existsSync('snapshots')) { console.error('Ingen snapshots/. Kør først: npm run fetch'); process.exit(1); }
const win = process.platform === 'win32';
if (spawnSync('claude', ['--version'], { stdio: 'ignore', shell: win }).status !== 0) {
  console.error('Claude Code (claude) blev ikke fundet.\nÅbn i stedet Claude Code i repositoryet og skriv: Følg prompts/extract-snapshots.md for mærkerne: kia, skoda');
  process.exit(1);
}

const info = (b) => {
  const dir = join('snapshots', b);
  const files = readdirSync(dir);
  const txt = files.filter((f) => f.endsWith('.txt'));
  const chars = txt.reduce((n, f) => n + statSync(join(dir, f)).size, 0);
  const prices = txt.reduce((n, f) => n + (readFileSync(join(dir, f), 'utf8').match(/\d{2,3}\.\d{3}\s?(kr|,-)/g) || []).length, 0);
  return { brand: b, pages: txt.length, chars, prices };
};
const all = readdirSync('snapshots', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => info(d.name));
const STATE = join('snapshots', '.extracted.json');
const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
// fingeraftryk af et mærkes indhold (.txt/.json/.pdf – ikke tidsstempler i .txt-hovedet)
const fingerprint = (b) => {
  const dir = join('snapshots', b);
  const h = createHash('sha256');
  for (const f of readdirSync(dir).filter((x) => /\.(txt|json|pdf)$/.test(x)).sort()) {
    let c = readFileSync(join(dir, f));
    if (f.endsWith('.txt')) c = Buffer.from(c.toString('utf8').replace(/^URL:.*\nDATO:.*\n/, ''));
    h.update(f).update(c);
  }
  return h.digest('hex').slice(0, 16);
};
if (process.argv.includes('--list')) {
  console.table(all.map((i) => ({ ...i, status: !state[i.brand] ? 'aldrig udtrukket' : state[i.brand].hash === fingerprint(i.brand) ? 'uændret' : 'ÆNDRET' })));
  process.exit(0);
}
const onlyChanges = process.argv.includes('--changes');
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
let brands = args.length ? args : all.filter((i) => i.prices > 0 && i.chars > 3000).map((i) => i.brand);
if (onlyChanges) {
  const before = brands.length;
  brands = brands.filter((b) => state[b]?.hash !== fingerprint(b));
  console.log(brands.length ? `Ændrede/nye snapshots: ${brands.join(', ')} (${before - brands.length} uændrede springes over)` : 'Ingen mærker har ændrede snapshots siden sidste udtræk.');
}
if (!args.length) {
  const skipped = all.filter((i) => !brands.includes(i.brand)).map((i) => i.brand);
  if (skipped.length) console.log(`Springer over (ingen priser/for lidt indhold): ${skipped.join(', ')}  – se: npm run extract -- --list`);
}
const base = readFileSync('prompts/extract-snapshots.md', 'utf8');
let failed = 0;

const runOne = (b) => new Promise((resolve) => {
  const i = info(b);
  console.log(`\n=== ${b}: ${i.pages} sider, ${Math.round(i.chars / 1000)} k tegn, ${i.prices} prisangivelser ===`);
  console.log('(Claude arbejder; det kan tage flere minutter pr. mærke. Linjer nedenfor viser fremdrift.)');
  const prompt = `${base}\n\n---\nKør opgaven nu kun for mærket: ${b} (snapshots/${b}/). Rør ikke andre mærkers filer. Arbejd effektivt: læs .txt og .json først, brug .html kun hvis de ikke rækker.`;
  const child = spawn('claude', ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--allowedTools', 'Read,Write,Edit,Glob,Grep,Bash(npm run validate),Bash(npm test),Bash(pdftotext:*)'], { stdio: ['ignore', 'pipe', 'inherit'], shell: false });
  let buf = '';
  child.stdout.on('data', (d) => {
    buf += d;
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        const ev = JSON.parse(line);
        if (ev.type === 'assistant') {
          for (const c of ev.message?.content ?? []) {
            if (c.type === 'tool_use') {
              const t = c.input?.file_path || c.input?.path || c.input?.command || c.input?.pattern || '';
              console.log(`  → ${c.name} ${String(t).slice(0, 110)}`);
            } else if (c.type === 'text' && c.text.trim()) console.log(`  ${c.text.trim().split('\n')[0].slice(0, 160)}`);
          }
        } else if (ev.type === 'result') console.log(`\n${ev.result ?? ''}`);
      } catch { console.log(line.slice(0, 200)); }
    }
  });
  child.on('error', (e) => { console.error(`✗ ${b}: ${e.message}`); failed++; resolve(); });
  child.on('close', (code) => {
    if (code !== 0) { failed++; console.error(`✗ ${b} afsluttede med kode ${code}`); }
    else { state[b] = { hash: fingerprint(b), at: new Date().toISOString() }; writeFileSync(STATE, JSON.stringify(state, null, 1)); }
    resolve();
  });
});

for (const b of brands) {
  if (!existsSync(join('snapshots', b))) { console.error(`Ukendt mærke ${b}`); failed++; continue; }
  await runOne(b);
}
console.log('\nGennemgå: git diff --stat data && npm run validate');
process.exit(failed ? 1 : 0);
