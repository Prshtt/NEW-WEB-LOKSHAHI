import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(({ command }) => {
  const isBuild = command === 'build';
  if (isBuild && process.env.NODE_ENV !== 'production') {
    process.env.NODE_ENV = 'production';
  }

  return {
    plugins: [react(), tailwindcss()],
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      sourcemap: false,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('firebase') || id.includes('@supabase')) {
                return 'vendor-db';
              }
              if (id.includes('react') || id.includes('lucide-react')) {
                return 'vendor-react';
              }
              return 'vendor';
            }
          }
        }
      }
    },
    server: {
      allowedHosts: true as const,
      hmr: {
        clientPort: 443,
      },
      watch: null,
    },
  };
});
