#!/usr/bin/env node
// Henter prisliste- og specifikationsdata på din egen computer og opdaterer data/families.
//   node scripts/fetch-local.mjs                       → kør alle importører (VW, Toyota, Xpeng, Leapmotor, Renault, Ford, Cupra, Nissan)
//   node scripts/fetch-local.mjs --only=ford,nissan     → kun udvalgte importører
//   node scripts/fetch-local.mjs --snapshots            → hent også gengivne sider (browser) fra JavaScript-tunge mærker
//   node scripts/fetch-local.mjs --snapshots --brand=kia,skoda
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a.startsWith(`--${n}=`));
const run = (cmd, a, opts = {}) => spawnSync(cmd, a, { stdio: 'inherit', shell: process.platform === 'win32', ...opts });
const has = (cmd, test = ['--version']) => spawnSync(cmd, test, { stdio: 'ignore', shell: process.platform === 'win32' }).status !== null && spawnSync(cmd, test, { stdio: 'ignore', shell: process.platform === 'win32' }).error === undefined;

const major = Number(process.versions.node.split('.')[0]);
if (major < 20) { console.error(`Node 20+ kræves (du har ${process.versions.node}).`); process.exit(1); }

const missing = [];
if (!has('curl')) missing.push('curl');
if (!has('pdftotext', ['-v'])) missing.push('pdftotext (poppler)');
if (missing.length) {
  console.error(`Mangler: ${missing.join(', ')}\n` +
    '  macOS:   brew install poppler\n  Ubuntu:  sudo apt install poppler-utils curl\n  Windows: scoop install poppler  (eller choco install poppler) – curl følger med Windows 10+');
  process.exit(1);
}
if (!existsSync('node_modules')) { console.log('Installerer afhængigheder …'); if (run('npm', ['install']).status !== 0) process.exit(1); }

let failed = false;
console.log('\n== Importører ==');
const only = flag('only');
if (run('npx', ['tsx', 'scripts/import-sources.ts', ...(only ? [only] : [])]).status !== 0) failed = true;

console.log('\n== Validering ==');
if (run('npm', ['run', '--silent', 'validate']).status !== 0) failed = true;

if (args.includes('--snapshots')) {
  console.log('\n== Browser-snapshots (JavaScript-tunge sider) ==');
  const b = flag('brand');
  run('npx', ['playwright', 'install', 'chromium']);
  if (run('node', ['scripts/snapshot-browser.mjs', ...(b ? [b] : [])]).status !== 0) failed = true;
  console.log('\nSnapshots ligger i snapshots/. Zip mappen og send den, eller commit med: git add -f snapshots');
}

console.log('\n== Ændringer i data/ ==');
run('git', ['status', '--short', 'data']);
run('git', ['diff', '--stat', '--', 'data']);
if (failed) { console.error('\nNogle trin fejlede – se meldinger ovenfor. Uændrede mærker er ikke berørt.'); process.exit(1); }
console.log('\nFærdig. Gennemgå ændringerne (git diff data) og commit dem.');
