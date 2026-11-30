#!/usr/bin/env node
// Henter prisliste- og specifikationsdata på din egen computer og opdaterer data/families.
//   node scripts/fetch-local.mjs                       → kør alle importører (VW, Toyota, Xpeng, Leapmotor, Renault, Ford, Cupra, Nissan, Hyundai, MG, Kia, Škoda) + Euro NCAP
//   node scripts/fetch-local.mjs --only=ford,nissan     → kun udvalgte importører
//   node scripts/fetch-local.mjs --no-snapshots         → spring browser-delen over
//   node scripts/fetch-local.mjs --brand=kia,skoda      → begræns browser-delen til udvalgte mærker
//   node scripts/fetch-local.mjs --headed               → vis browseren (ét vindue ad gangen); også --concurrency=, --max-pages=, --verbose
// Standard: kører importørerne OG henter gengivne sider (browser) fra de JavaScript-tunge mærker og pakker dem i snapshots.tgz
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

console.log('\n== Euro NCAP ==');
if (run('npx', ['tsx', 'scripts/import-euroncap.ts']).status !== 0) failed = true;

console.log('\n== Validering ==');
if (run('npm', ['run', '--silent', 'validate']).status !== 0) failed = true;

if (!args.includes('--no-snapshots')) {
  console.log('\n== Browser-snapshots (JavaScript-tunge sider) ==');
  const b = flag('brand');
  run('npx', ['playwright', 'install', 'chromium']);
  // videresend browser-flag: --headed, --concurrency=, --max-pages=, --chromium=, --verbose
  const pass = args.filter((a) => /^--(headed|verbose|concurrency=|max-pages=|chromium=|out=)/.test(a));
  if (args.includes('--headed') && !args.some((a) => a.startsWith('--concurrency='))) pass.push('--concurrency=1'); // ét synligt vindue ad gangen
  if (run('node', ['scripts/snapshot-browser.mjs', ...(b ? [b] : []), ...pass]).status !== 0) console.warn('Browser-snapshots fejlede helt eller delvist (enkelte sider kan være blokeret).');
  const tar = run('tar', ['-czf', 'snapshots.tgz', 'snapshots']);
  console.log(tar.status === 0
    ? '\nSnapshots ligger i snapshots/ og er pakket i snapshots.tgz.\nSend snapshots.tgz (eller mappen) til Claude, eller commit den: git add -f snapshots && git commit -m "Tilføj snapshots" && git push'
    : '\nSnapshots ligger i snapshots/ – send mappen til Claude.');
}

console.log('\n== Ændringer i data/ ==');
run('git', ['status', '--short', 'data']);
run('git', ['diff', '--stat', '--', 'data']);
if (failed) { console.error('\nNogle trin fejlede – se meldinger ovenfor. Uændrede mærker er ikke berørt.'); process.exit(1); }
console.log('\nFærdig. Gennemgå ændringerne (git diff data) og commit dem.');
