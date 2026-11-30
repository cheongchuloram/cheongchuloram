import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

export default async function startVite() {
  const server = await createServer({
    configFile: fileURLToPath(new URL('./vite.config.js', import.meta.url)),
    mode: 'e2e',
    logLevel: 'error',
    server: { host: 'localhost', port: 15173, strictPort: true },
  });
  try {
    await server.listen();
  } catch (error) {
    await server.close();
    throw error;
  }
  return () => server.close();
}
