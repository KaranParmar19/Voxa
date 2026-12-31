import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

const apiTarget = process.env.VITE_SERVER_URL || 'http://localhost:5001'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    !process.env.VITEST && nodePolyfills(),
  ].filter(Boolean),
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
    hmr: {
      host: 'localhost',
      port: 5173,
    },
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/uploads': {
        target: apiTarget,
        changeOrigin: true,
      },
      '/socket.io': {
        target: apiTarget,
        changeOrigin: true,
        ws: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(rawId) {
          const id = rawId.replace(/\\/g, '/');
          if (!id.includes('node_modules')) return;
          if (id.includes('monaco-editor/esm/vs/base')) return 'monaco-base';
          if (id.includes('monaco-editor/esm/vs/platform')) return 'monaco-platform';
          if (id.includes('monaco-editor/esm/vs/editor/contrib')) return 'monaco-contrib';
          if (id.includes('monaco-editor/esm/vs/editor/common')) return 'monaco-common';
          if (id.includes('monaco-editor/esm/vs/editor')) return 'monaco-editor';
          if (id.includes('monaco-editor/esm/vs/basic-languages') || id.includes('monaco-editor/esm/vs/language')) return 'monaco-langs';
          if (id.includes('monaco-editor')) return 'monaco-other';
          if (id.includes('fabric')) return 'vendor-fabric';
          if (id.includes('framer-motion')) return 'vendor-motion';
          if (id.includes('lucide-react')) return 'vendor-icons';
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setupTests.js',
    globals: true,
  },
})
