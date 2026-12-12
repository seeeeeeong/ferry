import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: 'index.html',
        host: 'host.html',
        bench: 'bench.html',
        remote: 'remote.html',
      },
    },
  },
});
