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
    base: artifact ? './' : '/',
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
