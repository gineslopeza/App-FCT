/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
// Cada publicación de la web tiene su propio identificador (el commit en GitHub Actions): las pestañas abiertas lo
// comparan con version.json para saber que hay una versión nueva y recargarse solas.
const build = (process.env.GITHUB_SHA ?? '').slice(0, 12) || `local-${Date.now()}`;

// `base: './'` para que funcione igual en Tauri, en GitHub Pages o abierto desde una carpeta.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), {
    name: 'version-json',
    apply: 'build',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, build }) }); },
  }],
  define: { __APP_VERSION__: JSON.stringify(version), __APP_BUILD__: JSON.stringify(build) },
  clearScreen: false,
  server: { port: 5174, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  test: { include: ['tests/**/*.test.ts'] },
});
