#!/usr/bin/env node
// Starter Claude Code (claude -p) lokalt og lader den udtrække katalogdata fra snapshots/ efter prompts/extract-snapshots.md.
//   npm run extract                 → alle mærker i snapshots/ med brugbart indhold
//   npm run extract -- kia skoda    → udvalgte mærker (ét Claude-kald pr. mærke)
//   npm run extract -- --list       → vis mærker og hvor meget indhold de har
// Viser løbende hvad Claude læser og skriver, så du kan se at den arbejder.
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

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
if (process.argv.includes('--list')) {
  console.table(all);
  process.exit(0);
}
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
let brands = args.length ? args : all.filter((i) => i.prices > 0 && i.chars > 3000).map((i) => i.brand);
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
  child.on('close', (code) => { if (code !== 0) { failed++; console.error(`✗ ${b} afsluttede med kode ${code}`); } resolve(); });
});

for (const b of brands) {
  if (!existsSync(join('snapshots', b))) { console.error(`Ukendt mærke ${b}`); failed++; continue; }
  await runOne(b);
}
console.log('\nGennemgå: git diff --stat data && npm run validate');
process.exit(failed ? 1 : 0);
