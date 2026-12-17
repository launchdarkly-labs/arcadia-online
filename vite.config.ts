import { defineConfig } from 'vite';

// Relative base so the same `dist/` works on Vercel and GitHub Pages.
export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: 4318,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4318,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    assetsInlineLimit: 4096,
  },
  resolve: {
    alias: {
      // The ESM build only has named exports. The UMD bundle is what
      // `import Phaser from 'phaser'` resolves to at runtime.
      phaser: 'phaser/dist/phaser.js',
    },
  },
  optimizeDeps: {
    include: ['phaser'],
  },
});
