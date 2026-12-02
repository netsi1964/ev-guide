// Orkestrator: finder huller i kataloget, sender indsamler, kontrollant og billedagent ud, lægger resultatet
// ind med projektets egne scripts, validerer og ruller tilbage ved fejl. Ingen sprogmodel bestemmer flowet.
//
//   npm run agents -- --plan                    vis hvad der mangler, uden at kalde nogen model
//   npm run agents -- --brand Volvo             kør ét mærke
//   npm run agents -- --max-brands 3 --images   tre mærker med flest huller + fotos
//   npm run agents -- --until-done --commit     bliv ved til intet nyt kommer ind; commit på en agents/-gren
//   npm run agents -- --inbox                   kør de mærker, der ligger PDF'er til i agents/inbox/<mærke>/
//   npm run agents -- --all-brands --push       alle mærker; hvert mærke valideres, committes og pushes med det samme
//   npm run agents -- --videos --push           find og kontrollér YouTube-videoer til modeller uden videoer
//
// Se agents/README.md.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { AGENTS_DIR, ROOT, config } from './config';
import { modelKey } from '../src/lib/catalog';
import { brandPrompt, brandsWithGaps, loadCatalog, modelsWithoutImage } from './lib/catalog';
import { Budget, BudgetExhausted } from './lib/llm';
import { exhausted, loadState, record, saveState } from './lib/state';
import { closeTools, localPdfText, preload } from './lib/tools';
import { collect } from './roles/collector';
import { pickImage } from './roles/images';
import { findVideos } from './roles/videos';
import { verify } from './roles/verifier';

const { values: args } = parseArgs({
  options: {
    plan: { type: 'boolean', default: false },
    brand: { type: 'string', multiple: true },
    'max-brands': { type: 'string' },
    'all-brands': { type: 'boolean', default: false },
    resume: { type: 'boolean', default: false },
    'resume-hours': { type: 'string', default: '24' },
    push: { type: 'boolean', default: false },
    images: { type: 'boolean', default: false },
    videos: { type: 'boolean', default: false },
    'max-videos': { type: 'string' },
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
const STATUS = join(AGENTS_DIR, 'out', 'status.md');
/**
 * Løbende status: linje i agents/out/status.md, macOS-notifikation (AGENT_NOTIFY=false slår fra) og – hvis
 * AGENT_NTFY_TOPIC er sat – push til telefonen via ntfy.sh. Kun mærke og antal sendes, aldrig data eller nøgler.
 */
/**
 * Statustabel i agents/out/status.md: én tabel pr. kørsel, én række pr. trin, med forbrug for trinnet og
 * løbende sum. Tabellen skrives som Markdown, så den kan læses direkte i editoren eller på GitHub.
 */
let lastSpent = 0;
function statusHeader(title: string) {
  mkdirSync(join(AGENTS_DIR, 'out'), { recursive: true });
  lastSpent = 0;
  writeFileSync(
    STATUS,
    `\n## ${new Date().toLocaleString('da-DK')} · ${title}\n\n| Tid | Trin | Nye varianter | Nye værdier | Forbrug ($) | Sum ($) | Note |\n|---|---|---:|---:|---:|---:|---|\n`,
    { flag: 'a' },
  );
}
function statusRow(step: string, budget: Budget, v: number | '' = '', o: number | '' = '', note = '') {
  const step$ = budget.spent - lastSpent;
  lastSpent = budget.spent;
  const time = new Date().toLocaleTimeString('da-DK', { hour: '2-digit', minute: '2-digit' });
  writeFileSync(STATUS, `| ${time} | ${step} | ${v} | ${o} | ${step$.toFixed(3)} | ${budget.spent.toFixed(3)} | ${note.replace(/\|/g, '/')} |\n`, { flag: 'a' });
}

async function notify(title: string, message: string) {
  mkdirSync(join(AGENTS_DIR, 'out'), { recursive: true });
  if (process.platform === 'darwin' && process.env.AGENT_NOTIFY !== 'false') {
    spawnSync('osascript', ['-e', `display notification ${JSON.stringify(message)} with title ${JSON.stringify('Elbil-agenter: ' + title)}`]);
  }
  const topic = process.env.AGENT_NTFY_TOPIC?.trim();
  if (topic) {
    await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, { method: 'POST', body: message, headers: { Title: `Elbil-agenter: ${title}` } }).catch(() => {});
  }
}

const sh = (cmd: string, a: string[]) => spawnSync(cmd, a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const git = (...a: string[]) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const variantCount = () => loadCatalog().variants.length;
const counts = () => {
  const c = loadCatalog();
  return { variants: c.variants.length, values: c.observations.filter((o: any) => o.value !== null).length };
};

/** Committer (og evt. pusher) det, ét mærke har lagt ind, så intet går tabt, hvis kørslen stopper. */
function saveBrand(brand: string, v: number, o: number) {
  if (!args.commit && !args.push) return;
  if (!git('status', '--porcelain', 'data')) return;
  git('add', 'data');
  git('commit', '-m', `Agenter: ${brand} (+${v} varianter, +${o} værdier)\n\nIndsamlet og kontrolleret af agents/ ${today}; rapporter i agents/out/ lokalt.`);
  if (!args.push) return;
  const upstream = sh('git', ['rev-parse', '--abbrev-ref', '@{u}']).status === 0;
  const r = sh('git', ['push', ...(upstream ? [] : ['-u', 'origin', git('branch', '--show-current')])]);
  if (r.status !== 0) throw new Error(`git push fejlede: ${(r.stderr || r.stdout).trim().split('\n').pop()}`);
}

/** Sikkerhedskopi af de filer, en import kan ændre, så en fejlet validering kan rulles tilbage. */
function snapshot(files: string[], dirs: string[]) {
  const content = new Map(files.map((f) => [f, existsSync(join(ROOT, f)) ? readFileSync(join(ROOT, f)) : null]));
  // Hele mappens indhold gemmes – ikke kun fillisten – så også ændrede filer kan gendannes. Ellers efterlader en
  // fejlet import observationer, der peger på kilder, som tilbagerulningen har fjernet, og alle senere mærker fejler.
  const listing = new Map(dirs.map((d) => [d, new Map(readdirSync(join(ROOT, d)).map((f) => [f, readFileSync(join(ROOT, d, f))]))]));
  return () => {
    for (const [f, c] of content) c ? writeFileSync(join(ROOT, f), c) : rmSync(join(ROOT, f), { force: true });
    for (const [d, before] of listing) {
      for (const f of readdirSync(join(ROOT, d))) if (!before.has(f)) rmSync(join(ROOT, d, f), { force: true });
      for (const [f, c] of before) if (!existsSync(join(ROOT, d, f)) || !readFileSync(join(ROOT, d, f)).equals(c)) writeFileSync(join(ROOT, d, f), c);
    }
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

/**
 * --resume (og --resume-hours, standard 24): spring mærker over, der er kørt færdigt inden for de seneste timer (standard 24), så en
 * afbrudt eller genstartet kørsel ikke betaler for det samme arbejde igen. Mærker, der fejlede (validering eller
 * fejl undervejs), tages med igen; «intet JSON i svaret» tæller som færdigt.
 */
function recentlyDone(state: ReturnType<typeof loadState>, brand: string) {
  if (!args.resume) return false;
  const e = state.brands[brand];
  if (!e?.last) return false;
  const hours = Number(args['resume-hours']) || 24;
  const fresh = Date.now() - Date.parse(e.last) < hours * 3600_000;
  return fresh && (!e.note || e.note === 'intet JSON i svaret');
}

async function dataRound(budget: Budget, state: ReturnType<typeof loadState>): Promise<number> {
  const max = args['max-brands'] ? Number(args['max-brands']) : args['all-brands'] ? Infinity : 3;
  const known = [...new Set(loadCatalog().variants.map((v: any) => v.brand).concat(brandsWithGaps().map((b) => b.brand)))];
  const fromInbox = args.inbox ? inboxBrands().map((d) => known.find((b) => slug(b).replace(/^-|-$/g, '') === d) ?? d) : [];
  const brands = args.brand?.length
    ? args.brand
    : args.inbox
      ? fromInbox
      : [...new Set([...brandsWithGaps().map((b) => b.brand), ...(args['all-brands'] ? known.sort((a, b) => a.localeCompare(b, 'da')) : [])])]
          .filter((b) => !exhausted(state, 'brands', b))
          .filter((b) => !recentlyDone(state, b))
          .slice(0, max);
  let added = 0;
  for (const brand of brands) {
    if (budget.exhausted) break;
    log(`\n## ${brand}`);
    const dir = join(runDir, slug(brand));
    mkdirSync(dir, { recursive: true });
    const before = counts();
    try {
      const { raw, families } = await collect(brand, brandPrompt(brand, today) + inbox(brand), budget, log);
      writeFileSync(join(dir, 'answer.md'), raw);
      log(`  indsamler: ${families.length} familier, ${families.reduce((n, f) => n + (f.variants?.length ?? 0), 0)} varianter`);
      if (!families.length) {
        statusRow(brand, budget, 0, 0, 'intet JSON i svaret');
        record(state, 'brands', brand, 0, 'intet JSON i svaret');
        continue;
      }
      const checked = await verify(families, budget, log);
      writeFileSync(join(dir, 'verified.json'), JSON.stringify(checked.families, null, 2));
      writeFileSync(join(dir, 'verify-report.txt'), checked.report.join('\n'));

      const restore = snapshot(['data/sources.json'], ['data/families']);
      const imp = sh('npx', ['tsx', 'scripts/import-llm-data.ts', join(dir, 'verified.json'), '--merge']);
      writeFileSync(join(dir, 'import-report.txt'), imp.stdout + imp.stderr);
      let err = imp.status === 0 ? validate() : imp.stderr;
      let partial = '';
      if (err) {
        restore();
        // Én dårlig modelfamilie skal ikke koste hele mærket: prøv hver familie for sig, og behold dem, der består.
        const kept: string[] = [];
        const dropped: string[] = [];
        for (const fam of checked.families) {
          const one = join(dir, `family-${slug(fam.family ?? 'ukendt')}.json`);
          writeFileSync(one, JSON.stringify([fam], null, 2));
          const undo = snapshot(['data/sources.json'], ['data/families']);
          const r = sh('npx', ['tsx', 'scripts/import-llm-data.ts', one, '--merge']);
          const e = r.status === 0 ? validate() : r.stderr;
          if (e) {
            undo();
            dropped.push(`${fam.family}: ${e.split('\n').slice(1, 2).join('').replace(/^- /, '')}`);
          } else kept.push(fam.family);
        }
        writeFileSync(join(dir, 'import-report.txt'), `${imp.stdout + imp.stderr}\n\nFamilie for familie:\nbeholdt: ${kept.join(', ')}\nfjernet:\n${dropped.join('\n')}\n`);
        if (kept.length) {
          err = null;
          partial = ` · ${dropped.length} familie(r) fjernet ved validering`;
          log(`  ! validering fejlede for ${dropped.length} familie(r) – resten beholdt:\n${dropped.map((l) => '    ' + l).join('\n')}`);
        }
      }
      if (err) {
        statusRow(brand, budget, 0, 0, 'validering fejlede – rullet tilbage');
        await notify(brand, 'validering fejlede – rullet tilbage');
        log(`  ✗ validering fejlede – rullet tilbage:\n${err.split('\n').slice(0, 6).map((l) => '    ' + l).join('\n')}`);
        record(state, 'brands', brand, 0, 'validering fejlede');
        continue;
      }
      const after = counts();
      const [v, o] = [after.variants - before.variants, after.values - before.values];
      added += v + o;
      record(state, 'brands', brand, v + o);
      saveBrand(brand, v, o);
      log(`  ✓ ${v} nye varianter, ${o} nye værdier`);
      statusRow(brand, budget, v, o, (v + o ? (args.push ? 'pushet' : '') : 'intet nyt') + partial);
      await notify(brand, v + o ? `${v} nye varianter og ${o} nye værdier${args.push ? ' – pushet' : ''} · forbrug ${budget}` : `intet nyt · forbrug ${budget}`);
    } catch (e) {
      if (e instanceof BudgetExhausted) throw e;
      log(`  ✗ fejl: ${(e as Error).message}`);
      statusRow(brand, budget, 0, 0, `fejl: ${(e as Error).message.slice(0, 100)}`);
      await notify(brand, `fejl: ${(e as Error).message.slice(0, 140)}`);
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

/** Modeller i kataloget uden udvalgte videoer. */
function modelsWithoutVideos() {
  const c = loadCatalog() as any;
  const have = new Set((c.videos ?? []).map((v: any) => v.model_key));
  const out = new Map<string, { key: string; brand: string; model: string }>();
  for (const v of c.variants) {
    if (v.status !== 'active') continue;
    const key = modelKey(v);
    if (!have.has(key) && !out.has(key)) out.set(key, { key, brand: v.brand, model: v.model });
  }
  return [...out.values()];
}

async function videoRound(budget: Budget, state: ReturnType<typeof loadState>): Promise<number> {
  const max = args['max-videos'] ? Number(args['max-videos']) : args['all-brands'] ? Infinity : 16;
  const todo = modelsWithoutVideos().filter((m) => !exhausted(state, 'videos', m.key)).slice(0, max);
  if (!todo.length) return 0;
  log(`\n## Videoer (${todo.length} modeller)`);
  const dir = join(runDir, 'videos');
  mkdirSync(dir, { recursive: true });
  const before = ((loadCatalog() as any).videos ?? []).length;
  let found = 0;
  for (let i = 0; i < todo.length && !budget.exhausted; i += 8) {
    const batch = todo.slice(i, i + 8);
    const cands = await findVideos(batch, budget);
    const file = join(dir, `candidates-${i / 8}.json`);
    writeFileSync(file, JSON.stringify(cands, null, 2));
    const r = sh('python3', ['-I', 'scripts/import-videos.py', file]);
    writeFileSync(join(dir, `check-${i / 8}.txt`), r.stdout + r.stderr);
    const ok = (r.stdout.match(/^✓/gm) ?? []).length;
    found += ok;
    for (const m of batch) record(state, 'videos', m.key, cands.some((c) => c.key === m.key) && r.stdout.includes(`✓ ${m.key}:`) ? 1 : 0);
    log(`  ${batch.map((m) => m.key).join(', ')}: ${cands.length} forslag, ${ok} godkendt`);
  }
  saveState(state);
  sh('npx', ['tsx', 'scripts/build-catalog.ts']);
  const added = ((loadCatalog() as any).videos ?? []).length - before;
  statusRow('videoer', budget, '', added, `${todo.length} modeller`);
  if (added) {
    saveBrand('videoer', 0, added);
    await notify('videoer', `${added} nye videoer til ${todo.length} modeller · forbrug ${budget}`);
  }
  return found;
}

async function main() {
  if (args.plan) {
    const state = loadState();
    console.log('Mærker med manglende modeller (flest høj prioritet først):');
    for (const b of brandsWithGaps()) console.log(`  ${exhausted(state, 'brands', b.brand) ? '(udtømt) ' : recentlyDone(state, b.brand) ? '(springes over: --resume) ' : ''}${b.brand}: ${b.missing.map((m) => m.model).join(', ')}`);
    if (args['all-brands']) {
      const known = [...new Set(loadCatalog().variants.map((v: any) => v.brand).concat(brandsWithGaps().map((b) => b.brand)))].sort((a, b) => a.localeCompare(b, 'da'));
      const todo = known.filter((b) => !exhausted(state, 'brands', b) && !recentlyDone(state, b));
      console.log(`\n--all-brands${args.resume ? ' --resume' : ''}: ${todo.length} mærker køres: ${todo.join(', ')}`);
    }
    const noImg = modelsWithoutImage();
    console.log(`\nModeller uden foto (${noImg.length}): ${noImg.map((m) => `${m.brand} ${m.model}`).join(', ')}`);
    return;
  }
  // Opsætning tjekkes før start, så en manglende nøgle ikke tæller som et mislykket forsøg på et mærke.
  const missing = [
    !config.apiKey && 'OPENROUTER_API_KEY (eller gem den i nøgleringen med «npm run agents:key»)',
    (!args['no-data'] || args.videos) && !config.models.collector && 'AGENT_MODEL_COLLECTOR',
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
  statusHeader(`${args['all-brands'] ? 'alle mærker' : args.brand?.join(', ') ?? 'mærker med huller'} · budget $${config.maxUsd}${args.push ? ' · pusher løbende' : ''}`);
  await notify('start', `${args['all-brands'] ? 'alle mærker' : args.brand?.join(', ') ?? 'mærker med huller'} · budget $${config.maxUsd}${args.push ? ' · pusher løbende' : ''}`);
  try {
    for (let round = 1; ; round++) {
      let added = 0;
      if (!args['no-data']) added += await dataRound(budget, state);
      if (args.images) added += await imageRound(budget, state);
      if (args.videos) added += await videoRound(budget, state);
      log(`\nRunde ${round}: ${added} nye · forbrug ${budget}`);
      if (!args['until-done'] || added === 0 || budget.exhausted || args.brand?.length || args.inbox) break;
    }
  } catch (e) {
    if (!(e instanceof BudgetExhausted)) throw e;
    log(`\nStoppet: ${(e as Error).message}`);
    statusRow('stoppet', budget, '', '', (e as Error).message);
    await notify('stoppet', (e as Error).message);
  } finally {
    await closeTools();
  }
  sh('npx', ['tsx', 'scripts/build-catalog.ts']);
  const changed = git('status', '--porcelain', 'data', 'scripts/commons-images.json', 'public/images');
  if ((args.commit || args.push) && changed) {
    git('add', 'data', 'scripts/commons-images.json', 'public/images');
    git('commit', '-m', `Agenter: data indsamlet ${today}\n\nSe agents/out/ lokalt for svar og kontrolrapporter. Gennemgå før merge.`);
    if (args.push) sh('git', ['push']);
    log(`\nCommittet på ${git('branch', '--show-current')}${args.push ? ' og pushet' : '. Gennemgå ændringerne, og push grenen / lav en pull request, når de er i orden'}.`);
  } else if (changed) log('\nÆndringer ligger i arbejdsmappen (ikke committet).');
  log(`Rapport: ${runDir}/report.md`);
  writeFileSync(join(runDir, 'report.md'), summary.join('\n') + '\n');
  writeFileSync(STATUS, `| | **I alt** | | | | **${budget.spent.toFixed(3)}** | ${budget.calls} kald |\n`, { flag: 'a' });
  await notify('færdig', `forbrug ${budget} · rapport i agents/out/`);
}

main().catch(async (e) => {
  await closeTools();
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
