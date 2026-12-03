import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Bygge-id: commit-sha i GitHub Actions (GITHUB_SHA), ellers tidsstempel. Det indbygges i appen (__BUILD_ID__) og skrives
// til build.json ved siden af den; appen sammenligner de to og tilbyder genindlæsning, når en nyere version er udgivet.
const buildId = (process.env.BUILD_ID ?? process.env.GITHUB_SHA?.slice(0, 12) ?? Date.now().toString(36)).trim();
const buildInfo = (): Plugin => ({
  name: 'build-info',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'build.json', source: JSON.stringify({ build_id: buildId, built_at: new Date().toISOString() }) + '\n' });
  },
});

// `vite build --mode artifact` (npm run build:artifact) bygger en udgave til Claude-Artifacts:
// relative stier, router i hukommelsen og kataloget som separat catalog.json.
export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact';
  const testing = !!process.env.VITEST;
  return {
    // BASE_PATH=/ev-guide/ ved GitHub Pages (se .github/workflows/pages.yml).
    base: artifact ? './' : (process.env.BASE_PATH ?? '/'),
    // Appens version (package.json) vises i bunden af siden; datafilernes version kommer fra kataloget.
    define: {
      __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(here('./package.json'), 'utf8')).version),
      __BUILD_ID__: JSON.stringify(buildId),
    },
    // build.json hører kun til den almindelige (Pages-)build; Artifact-værten opdaterer selv åbne sider.
    plugins: [tailwindcss(), svelte(), ...(artifact || testing ? [] : [buildInfo()])],
    resolve: {
      ...(testing ? { conditions: ['browser'] } : {}),
      alias: [
        ...(artifact ? [{ find: /^\.\/source\/catalog$/, replacement: here('./src/lib/source/catalog.artifact.ts') }] : []),
        { find: '$lib', replacement: here('./src/lib') },
      ],
    },
    build: artifact ? { outDir: 'dist-artifact', target: 'es2022', assetsInlineLimit: 0, copyPublicDir: true, rolldownOptions: { output: { inlineDynamicImports: true } } } : {},
    test: { include: ['tests/**/*.test.ts'], environment: 'node', setupFiles: ['tests/ui/setup.ts'] },
  };
});
