import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

function preferTypeScriptSources() {
  return {
    name: 'prefer-typescript-sources',
    enforce: 'pre' as const,
    resolveId(source: string, importer?: string) {
      if (!importer || !source.startsWith('.') || !source.endsWith('.js')) {
        return null;
      }

      const importerPath = importer.startsWith('file://')
        ? fileURLToPath(importer)
        : importer.split('?')[0];
      const typescriptPath = resolve(
        dirname(importerPath),
        `${source.slice(0, -3)}.ts`,
      );
      return existsSync(typescriptPath) ? typescriptPath : null;
    },
  };
}

export default defineConfig({
  plugins: [preferTypeScriptSources()],
  // Resolves the path aliases declared in tsconfig.json, including the ones
  // added by `nest g library`. Requires Vite 8, which ships this option.
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
  },
});
