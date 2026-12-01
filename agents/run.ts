// Orkestrator: finder huller i kataloget, sender indsamler, kontrollant og billedagent ud, lægger resultatet
// ind med projektets egne scripts, validerer og ruller tilbage ved fejl. Ingen sprogmodel bestemmer flowet.
//
//   npm run agents -- --plan                    vis hvad der mangler, uden at kalde nogen model
//   npm run agents -- --brand Volvo             kør ét mærke
//   npm run agents -- --max-brands 3 --images   tre mærker med flest huller + fotos
//   npm run agents -- --until-done --commit     bliv ved til intet nyt kommer ind; commit på en agents/-gren
//   npm run agents -- --inbox                   kør de mærker, der ligger PDF'er til i agents/inbox/<mærke>/
//
// Se agents/README.md.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { AGENTS_DIR, ROOT, config } from './config';
import { brandPrompt, brandsWithGaps, loadCatalog, modelsWithoutImage } from './lib/catalog';
import { Budget, BudgetExhausted } from './lib/llm';
import { exhausted, loadState, record, saveState } from './lib/state';
import { closeTools, localPdfText, preload } from './lib/tools';
import { collect } from './roles/collector';
import { pickImage } from './roles/images';
import { verify } from './roles/verifier';

const { values: args } = parseArgs({
  options: {
    plan: { type: 'boolean', default: false },
    brand: { type: 'string', multiple: true },
    'max-brands': { type: 'string', default: '3' },
    images: { type: 'boolean', default: false },
    'max-images': { type: 'string', default: '10' },
    'no-data': { type: 'boolean', default: false },
    inbox: { type: 'boolean', default: false },
    'until-done': { type: 'boolean', default: false },
    commit: { type: 'boolean', default: false },
    force: { type: 'boolean', default: false },
  },
});

const today = new Date().toISOString().slice(0, 10);
const runDir = join(AGENTS_DIR, 'out', new Date().toISOString().replace(/[:.]/g, '-'));
const summary: string[] = [];
const log = (s: string) => {
  console.log(s);
  summary.push(s);
};
const sh = (cmd: string, a: string[]) => spawnSync(cmd, a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const git = (...a: string[]) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const variantCount = () => loadCatalog().variants.length;

/** Sikkerhedskopi af de filer, en import kan ændre, så en fejlet validering kan rulles tilbage. */
function snapshot(files: string[], dirs: string[]) {
  const content = new Map(files.map((f) => [f, existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f)) : null]));
  const listing = new Map(dirs.map((d) => [d, new Set(readdirSync(join(ROOT, d)))]));
  return () => {
    for (const [f, c] of content) c ? writeFileSync(join(ROOT, f), c) : rmSync(join(ROOT, f), { force: true });
    for (const [d, before] of listing) for (const f of readdirSync(join(ROOT, d))) if (!before.has(f)) rmSync(join(ROOT, d, f), { force: true });
  };
}

function validate(): string | null {
  const r = sh('npx', ['tsx', 'scripts/build-catalog.ts', '--check']);
  return r.status === 0 ? null : (r.stdout + r.stderr).trim();
}

/**
 * Indbakke: agents/inbox/<mærke>/*.pdf med en .url-fil ved siden af (dokumentets offentlige adresse).
 * Teksten lægges ind under URL'en, så både indsamler og kontrollant læser den lokale kopi.
 */
function inbox(brand: string): string {
  const dir = join(AGENTS_DIR, 'inbox', slug(brand).replace(/^-|-$/g, ''));
  if (!existsSync(dir)) return '';
  const docs: string[] = [];
  for (const f of readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.pdf'))) {
    const urlFile = join(dir, f.replace(/\.pdf$/i, '.url'));
    if (!existsSync(urlFile)) {
      log(`  ! ${f}: mangler ${f.replace(/\.pdf$/i, '.url')} med dokumentets offentlige URL – springes over`);
      continue;
    }
    const url = readFileSync(urlFile, 'utf8').trim();
    preload(url, localPdfText(join(dir, f)));
    docs.push(`- ${url} (${f})`);
  }
  if (!docs.length) return '';
  log(`  indbakke: ${docs.length} dokument(er)`);
  return `\n\n## Documents provided by the editor\n\nThese official documents were downloaded by hand. Read them first with read_pdf or fetch_page using these URLs (the tools return the document text), and use the URL as the source:\n${docs.join('\n')}\n`;
}

const inboxBrands = () =>
  existsSync(join(AGENTS_DIR, 'inbox')) ? readdirSync(join(AGENTS_DIR, 'inbox')).filter((d) => readdirSync(join(AGENTS_DIR, 'inbox', d)).some((f) => f.endsWith('.pdf'))) : [];

async function dataRound(budget: Budget, state: ReturnType<typeof loadState>): Promise<number> {
  const max = Number(args['max-brands']);
  const known = [...new Set(loadCatalog().variants.map((v: any) => v.brand).concat(brandsWithGaps().map((b) => b.brand)))];
  const fromInbox = args.inbox ? inboxBrands().map((d) => known.find((b) => slug(b).replace(/^-|-$/g, '') === d) ?? d) : [];
  const brands = args.brand?.length
    ? args.brand
    : args.inbox
      ? fromInbox
      : brandsWithGaps().map((b) => b.brand).filter((b) => !exhausted(state, 'brands', b)).slice(0, max);
  let added = 0;
  for (const brand of brands) {
    if (budget.exhausted) break;
    log(`\n## ${brand}`);
    const dir = join(runDir, slug(brand));
    mkdirSync(dir, { recursive: true });
    const before = variantCount();
    try {
      const { raw, families } = await collect(brand, brandPrompt(brand, today) + inbox(brand), budget, log);
      writeFileSync(join(dir, 'answer.md'), raw);
      log(`  indsamler: ${families.length} familier, ${families.reduce((n, f) => n + (f.variants?.length ?? 0), 0)} varianter`);
      if (!families.length) {
        record(state, 'brands', brand, 0, 'intet JSON i svaret');
        continue;
      }
      const checked = await verify(families, budget, log);
      writeFileSync(join(dir, 'verified.json'), JSON.stringify(checked.families, null, 2));
      writeFileSync(join(dir, 'verify-report.txt'), checked.report.join('\n'));

      const restore = snapshot(['data/sources.json'], ['data/families']);
      const imp = sh('npx', ['tsx', 'scripts/import-llm-data.ts', join(dir, 'verified.json'), '--merge']);
      writeFileSync(join(dir, 'import-report.txt'), imp.stdout + imp.stderr);
      const err = imp.status === 0 ? validate() : imp.stderr;
      if (err) {
        restore();
        log(`  ✗ validering fejlede – rullet tilbage:\n${err.split('\n').slice(0, 6).map((l) => '    ' + l).join('\n')}`);
        record(state, 'brands', brand, 0, 'validering fejlede');
        continue;
      }
      const n = variantCount() - before;
      added += n;
      record(state, 'brands', brand, n);
      log(`  ✓ ${n} nye varianter`);
    } catch (e) {
      if (e instanceof BudgetExhausted) throw e;
      log(`  ✗ fejl: ${(e as Error).message}`);
      record(state, 'brands', brand, 0, (e as Error).message.slice(0, 200));
    } finally {
      saveState(state);
    }
  }
  return added;
}

async function imageRound(budget: Budget, state: ReturnType<typeof loadState>): Promise<number> {
  const todo = modelsWithoutImage().filter((m) => !exhausted(state, 'images', m.key)).slice(0, Number(args['max-images']));
  if (!todo.length) return 0;
  log(`\n## Fotos (${todo.length} modeller)`);
  const picksFile = join(ROOT, 'scripts/commons-images.json');
  const picks = JSON.parse(readFileSync(picksFile, 'utf8'));
  let found = 0;
  for (const m of todo) {
    if (budget.exhausted) break;
    const { pick, reason } = await pickImage(m.brand, m.model, budget);
    if (pick) {
      picks[m.key] = { file: pick.file, alt_da: pick.alt_da, family: m.family };
      found++;
      log(`  ✓ ${m.brand} ${m.model}: ${pick.file}`);
    } else log(`  – ${m.brand} ${m.model}: ${reason}`);
    record(state, 'images', m.key, pick ? 1 : 0, reason);
  }
  saveState(state);
  if (!found) return 0;
  const restore = snapshot(['scripts/commons-images.json', 'data/images.json'], ['public/images/models']);
  writeFileSync(picksFile, JSON.stringify(picks, null, 2) + '\n');
  const r = sh('python3', ['-I', 'scripts/import-commons-images.py', 'scripts/commons-images.json']);
  const err = r.status === 0 ? validate() : r.stderr;
  if (err) {
    restore();
    log(`  ✗ billedimporten fejlede – rullet tilbage: ${err.split('\n').slice(-3).join(' ')}`);
    return 0;
  }
  log(`  Husk at se fotoene efter: agenterne kan tage fejl af generation.`);
  return found;
}

async function main() {
  if (args.plan) {
    const state = loadState();
    console.log('Mærker med manglende modeller (flest høj prioritet først):');
    for (const b of brandsWithGaps()) console.log(`  ${exhausted(state, 'brands', b.brand) ? '(udtømt) ' : ''}${b.brand}: ${b.missing.map((m) => m.model).join(', ')}`);
    const noImg = modelsWithoutImage();
    console.log(`\nModeller uden foto (${noImg.length}): ${noImg.map((m) => `${m.brand} ${m.model}`).join(', ')}`);
    return;
  }
  // Opsætning tjekkes før start, så en manglende nøgle ikke tæller som et mislykket forsøg på et mærke.
  const missing = [
    !config.apiKey && 'OPENROUTER_API_KEY (eller gem den i nøgleringen med «npm run agents:key»)',
    !args['no-data'] && !config.models.collector && 'AGENT_MODEL_COLLECTOR',
    args.images && !config.models.vision && 'AGENT_MODEL_VISION',
  ].filter(Boolean);
  if (missing.length) throw new Error(`Mangler i agents/.env: ${missing.join(', ')} (se agents/.env.example).`);
  if (!config.models.verifier) console.warn('Bemærk: AGENT_MODEL_VERIFIER er ikke sat – værdier, der ikke kan bekræftes mekanisk, fjernes.');
  if (!args.force && git('status', '--porcelain', 'data', 'scripts/commons-images.json', 'public/images')) {
    throw new Error('data/, scripts/commons-images.json eller public/images har ucommittede ændringer. Commit dem først (eller brug --force).');
  }
  if (args.commit) {
    const branch = `agents/${today}`;
    if (git('branch', '--show-current') !== branch) {
      const exists = git('branch', '--list', branch);
      git('switch', ...(exists ? [branch] : ['-c', branch]));
    }
  }
  mkdirSync(runDir, { recursive: true });
  const budget = new Budget(config.maxUsd);
  const state = loadState();
  log(`# Agentkørsel ${new Date().toISOString()}\nBudget: $${config.maxUsd}`);
  try {
    for (let round = 1; ; round++) {
      let added = 0;
      if (!args['no-data']) added += await dataRound(budget, state);
      if (args.images) added += await imageRound(budget, state);
      log(`\nRunde ${round}: ${added} nye · forbrug ${budget}`);
      if (!args['until-done'] || added === 0 || budget.exhausted || args.brand?.length || args.inbox) break;
    }
  } catch (e) {
    if (!(e instanceof BudgetExhausted)) throw e;
    log(`\nStoppet: ${(e as Error).message}`);
  } finally {
    await closeTools();
  }
  sh('npx', ['tsx', 'scripts/build-catalog.ts']);
  const changed = git('status', '--porcelain', 'data', 'scripts/commons-images.json', 'public/images');
  if (args.commit && changed) {
    git('add', 'data', 'scripts/commons-images.json', 'public/images');
    git('commit', '-m', `Agenter: data indsamlet ${today}\n\nSe agents/out/ lokalt for svar og kontrolrapporter. Gennemgå før merge.`);
    log(`\nCommittet på ${git('branch', '--show-current')}. Gennemgå ændringerne, og push grenen / lav en pull request, når de er i orden.`);
  } else if (changed) log('\nÆndringer ligger i arbejdsmappen (ikke committet).');
  log(`Rapport: ${runDir}/report.md`);
  writeFileSync(join(runDir, 'report.md'), summary.join('\n') + '\n');
}

main().catch(async (e) => {
  await closeTools();
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
