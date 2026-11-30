import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, fileURLToPath(new URL('../../', import.meta.url)), 'API_PORT');
  return { plugins: [tailwindcss()], esbuild: { jsx: 'automatic' }, server: { proxy: { '/api': { target: `http://127.0.0.1:${process.env.API_PORT ?? env.API_PORT ?? '4317'}`, changeOrigin: true } } } };
});
