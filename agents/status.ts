// Viser den seneste agentkørsel fra agents/out/status.md som tabel med forbrug pr. trin og løbende sum.
//   npm run agents:status
// Forstår både tabelformatet (nye kørsler) og det ældre punktformat («- tid · **mærke** – … · forbrug $x af $y»).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AGENTS_DIR } from './config';

const file = join(AGENTS_DIR, 'out', 'status.md');
if (!existsSync(file)) {
  console.log('Ingen status endnu (agents/out/status.md findes ikke).');
  process.exit(0);
}
const lines = readFileSync(file, 'utf8').split('\n');

// Nyeste kørsel: fra sidste «## …»-overskrift eller sidste «start»-linje.
let from = 0;
lines.forEach((l, i) => {
  if (l.startsWith('## ') || / · \*\*start\*\* – /.test(l)) from = i;
});
const run = lines.slice(from).filter(Boolean);

if (run[0]?.startsWith('## ')) {
  console.log(run.join('\n'));
  process.exit(0);
}

const rows: { time: string; step: string; v: string; o: string; spent: number; note: string }[] = [];
let title = '';
for (const l of run) {
  const m = l.match(/^- (.+?) · \*\*(.+?)\*\* – (.*)$/);
  if (!m) continue;
  const [, when, step, msg] = m;
  if (step === 'start') {
    title = `${when} · ${msg}`;
    continue;
  }
  const spent = Number(msg.match(/forbrug \$([\d.]+)/)?.[1] ?? NaN);
  const v = msg.match(/(\d+) nye varianter/)?.[1] ?? '';
  const o = msg.match(/(\d+) nye (?:værdier|videoer)/)?.[1] ?? '';
  const note = msg.replace(/\d+ nye varianter og \d+ nye værdier/, '').replace(/ ?· ?forbrug .*$/, '').replace(/^ – /, '').trim();
  rows.push({ time: when.split(', ').pop()!.slice(0, 5), step, v, o, spent, note });
}

const pad = (s: string, n: number, right = false) => (right ? s.padStart(n) : s.padEnd(n));
const head = ['Tid', 'Trin', 'Nye varianter', 'Nye værdier', 'Forbrug ($)', 'Sum ($)', 'Note'];
const table: string[][] = [];
let last = 0;
for (const r of rows) {
  const step = Number.isNaN(r.spent) ? 0 : r.spent - last;
  if (!Number.isNaN(r.spent)) last = r.spent;
  table.push([r.time, r.step, r.v, r.o, step.toFixed(3), Number.isNaN(r.spent) ? '' : r.spent.toFixed(3), r.note]);
}
table.push(['', 'I alt', String(rows.reduce((n, r) => n + (Number(r.v) || 0), 0)), String(rows.reduce((n, r) => n + (Number(r.o) || 0), 0)), '', last.toFixed(3), '']);
const w = head.map((h, i) => Math.max(h.length, ...table.map((r) => r[i].length)));
const numeric = new Set([2, 3, 4, 5]);
const line = (r: string[]) => '| ' + r.map((c, i) => pad(c, w[i], numeric.has(i))).join(' | ') + ' |';
console.log(`Kørsel ${title}\n`);
console.log(line(head));
console.log('|' + w.map((n, i) => (numeric.has(i) ? '-'.repeat(n + 1) + ':' : '-'.repeat(n + 2))).join('|') + '|');
for (const r of table) console.log(line(r));
