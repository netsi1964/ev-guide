// Bygger Elbil-guiden som Claude-Artifact i dist-artifact/.
//   npm run build:artifact
// Resultat:
//   dist-artifact/page.html   – siden (uden <html>/<head>/<body>; Artifact-værten lægger skelettet om), JS og CSS inlinet
//   dist-artifact/catalog.json – data; kan udgives alene, når kun data er ændret
//   dist-artifact/assets/*     – skrifttyper
//   dist-artifact/images/**    – bilfotos
//   dist-artifact/files.json   – oversigt over filer, der skal udgives ved siden af page.html
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, 'dist-artifact');
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit' });

run('npx', ['tsx', 'scripts/build-catalog.ts']);
rmSync(out, { recursive: true, force: true });
run('npx', ['vite', 'build', '--mode', 'artifact']);

copyFileSync(join(root, 'src/generated/catalog.json'), join(out, 'catalog.json'));
rmSync(join(out, '_redirects'), { force: true });

const html = readFileSync(join(out, 'index.html'), 'utf8');
const inlined = [];
const scripts = [...html.matchAll(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g)].map((m) => m[1]);
const styles = [...html.matchAll(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g)].map((m) => m[1]);
if (scripts.length !== 1) throw new Error(`Forventede ét script i index.html, fandt ${scripts.length}`);
if (/<link rel="modulepreload"/.test(html)) throw new Error('Buildet har flere JS-filer; page.html understøtter kun én');

// CSS'ens url(...) peger på ./fil relativt til assets/; inlinet skal de pege på assets/fil.
const css = styles.map((f) => readFileSync(join(out, f), 'utf8').replace(/url\((["']?)\.?\/?(?!data:|https?:|assets\/)([^)"']+)\1\)/g, 'url($1assets/$2$1)')).join('\n');
const js = readFileSync(join(out, scripts[0]), 'utf8').replace(/<\/script/gi, '<\\/script').replace(/\uFFFD/g, '\\uFFFD');
inlined.push(scripts[0], ...styles);
const title = html.match(/<title>.*?<\/title>/)?.[0] ?? '<title>Elbil-guiden</title>';

const page = `${title.replace(/<title>.*<\/title>/, '<title>Elbil-guiden</title>')}
<meta name="description" content="Find, udforsk og sammenlign elbiler til salg i Danmark – med kilde og evidenstype på hvert tal">
<style>
${css}
</style>
<div id="app"></div>
<script type="module">
${js}
</script>
`;
writeFileSync(join(out, 'page.html'), page);
for (const f of [...inlined, 'index.html']) rmSync(join(out, f), { force: true });

const files = [];
const walk = (d) => {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    if (statSync(p).isDirectory()) walk(p);
    else if (!['page.html', 'files.json'].includes(e)) files.push(relative(out, p));
  }
};
walk(out);
files.sort();
writeFileSync(join(out, 'files.json'), JSON.stringify(files, null, 1) + '\n');
const kb = (p) => Math.round(statSync(join(out, p)).size / 1024);
console.log(`page.html ${kb('page.html')} KB · catalog.json ${kb('catalog.json')} KB · ${files.length} filer ved siden af siden`);
