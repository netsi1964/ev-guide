import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// `vite build --mode artifact` (npm run build:artifact) bygger en udgave til Claude-Artifacts:
// relative stier, router i hukommelsen og kataloget som separat catalog.json.
export default defineConfig(({ mode }) => {
  const artifact = mode === 'artifact';
  const testing = !!process.env.VITEST;
  return {
    // BASE_PATH=/ev-guide/ ved GitHub Pages (se .github/workflows/pages.yml).
    base: artifact ? './' : (process.env.BASE_PATH ?? '/'),
    // Appens version (package.json) vises i bunden af siden; datafilernes version kommer fra kataloget.
    define: { __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(here('./package.json'), 'utf8')).version) },
    plugins: [tailwindcss(), svelte()],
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
