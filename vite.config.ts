import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// @i18n podstawia własny jsx-runtime, który tłumaczy teksty interfejsu (src/i18n).
// Wtyczka Reacta każe go pakować jak bibliotekę; wyłączamy to, bo podgląd trzymałby wtedy stary słownik.
const ownRuntime = { name: 'kapixel-i18n', enforce: 'post' as const, configResolved(c: { optimizeDeps: { include?: string[] }; environments: Record<string, { optimizeDeps: { include?: string[] } }> }) {
  for (const e of [c, ...Object.values(c.environments)]) e.optimizeDeps.include = [...(e.optimizeDeps.include ?? []).filter((d) => !d.startsWith('@i18n')), 'react/jsx-runtime', 'react/jsx-dev-runtime'];
} };
export default defineConfig({
  base: './',
  plugins: [react({ jsxImportSource: '@i18n' }), ownRuntime],
  resolve: { alias: { '@i18n': fileURLToPath(new URL('./src/i18n', import.meta.url)) } },
  build: { chunkSizeWarningLimit: 1500 },
  test: { include: ['tests/**/*.test.ts'] },
});
