import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const port = process.env.PORT ?? loadEnv(mode, process.cwd(), 'PORT').PORT ?? '4000';
  const proxy = { '/graphql': `http://127.0.0.1:${port}` };

  return {
    plugins: [react(), tailwindcss()],
    server: { proxy },
    preview: { proxy },
  };
});
