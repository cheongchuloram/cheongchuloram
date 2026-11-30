import { defineConfig, mergeConfig } from 'vite';
import appConfig from '../vite.config.js';

export default defineConfig(mergeConfig(appConfig, {
  define: {
    'import.meta.env.VITE_API_URL': JSON.stringify(''),
    'import.meta.env.VITE_WS_URL': JSON.stringify('ws://127.0.0.1:18080'),
  },
  server: {
    proxy: { '/api': { target: 'http://127.0.0.1:18080' } },
  },
}));
