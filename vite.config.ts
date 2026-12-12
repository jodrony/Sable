import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';
import {parseNoteWithGemini} from './src/lib/geminiParse';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const geminiApiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '';

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'favicon-32x32.png',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'logo.png',
        ],
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          navigateFallbackDenylist: [/^\/api/],
          runtimeCaching: [
            {
              urlPattern: /^\/api\/.*/i,
              handler: 'NetworkOnly',
            },
          ],
        },
        manifest: {
          name: 'SABLE',
          short_name: 'SABLE',
          description: 'Minimal personal daily expense and net worth tracker in Indian Rupees.',
          display: 'standalone',
          start_url: '/',
          background_color: '#070709',
          theme_color: '#070709',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
      }),
      {
        name: 'sable-gemini-auto-middleware',
        configureServer(server) {
          server.middlewares.use('/api/parse-note', (req, res, next) => {
            if (req.method !== 'POST') {
              next();
              return;
            }
            let body = '';
            req.on('data', (chunk: Buffer) => {
              body += chunk.toString();
            });
            req.on('end', async () => {
              res.setHeader('Content-Type', 'application/json');
              try {
                const parsedBody = body ? (JSON.parse(body) as {text?: string}) : {};
                const text = typeof parsedBody.text === 'string' ? parsedBody.text.trim() : '';
                if (text.length > 300) {
                  res.statusCode = 400;
                  res.end(JSON.stringify({error: 'Note must be 300 characters or fewer.'}));
                  return;
                }
                if (!geminiApiKey || geminiApiKey === 'YOUR_GEMINI_API_KEY') {
                  res.statusCode = 200;
                  res.end(JSON.stringify({fallback: true, unconfigured: true, entries: []}));
                  return;
                }
                const entries = await parseNoteWithGemini(text, geminiApiKey);
                res.statusCode = 200;
                res.end(JSON.stringify({fallback: false, entries}));
              } catch (err) {
                const reason =
                  err instanceof Error && err.message.trim()
                    ? err.message.trim()
                    : 'Gemini request failed';
                res.statusCode = 502;
                res.end(JSON.stringify({fallback: true, entries: [], error: reason}));
              }
            });
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
      dedupe: ['react', 'react-dom'],
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react/jsx-runtime', 'motion/react'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
