import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const API = 'http://localhost:5000';

/** The API needs a few seconds to start its database, so wait rather than show errors. */
async function waitForApi() {
  for (let i = 0; i < 120; i++) {
    if (await fetch(`${API}/api/health`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  console.warn('The API did not answer within a minute. Check its output above.');
}

export default defineConfig(async ({ command }) => {
  if (command === 'serve') await waitForApi();
  return {
    plugins: [react()],
    server: { port: 5173, strictPort: true, proxy: { '/api': API } },
  };
});
