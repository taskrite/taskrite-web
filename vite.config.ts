import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { normalize, keys } = require('./release/client-env.cjs');
const { resolveReleaseConfig } = require('./release/config.cjs');

export default defineConfig(({ command, mode, isPreview }) => {
  const release = command === 'build' || isPreview;
  const environment = release
    ? normalize(resolveReleaseConfig(process.cwd()).environment)
    : { ...normalize(loadEnv(mode, process.cwd(), ['VITE_', 'REACT_APP_'])), ...normalize(process.env) };
  // Dev server only: proxy the API through the web origin. The refresh token is an HttpOnly cookie and the
  // access token lives in memory, so a reload restores the session from that cookie. With the web on
  // http://localhost:3000 and the API on https://localhost:7248 the cookie is cross-site and browsers drop
  // or withhold it, which logged developers out on F5. Same-origin proxying keeps it first-party.
  // Opt out with DEV_API_PROXY=0. Never used by build or preview.
  const devApiTarget = String(environment.VITE_API_BASE_URL || 'https://localhost:7248').replace(/\/+$/, '');
  const devApiProxy = command === 'serve' && !isPreview && process.env.DEV_API_PROXY !== '0';
  return {
    plugins: [
      react(),
      {
        name: 'taskrite-public-html-env',
        transformIndexHtml: {
          order: 'pre',
          handler: html =>
            html.replace(/%VITE_(API_BASE_URL|DEPLOYMENT_MODE)%/g, (_match, key) =>
              String(environment[`VITE_${key}`] ?? '').replace(
                /[&"<>]/g,
                character => ({ '&': '&amp;', '"': '&quot;', '<': '&lt;', '>': '&gt;' })[character]!,
              ),
            ),
        },
      },
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    // Release must never load .env.local; all browser settings are allowlisted.
    envDir: false,
    envPrefix: [],
    define: {
      ...Object.fromEntries(
        keys.map((key: string) => [`import.meta.env.VITE_${key}`, JSON.stringify(environment[`VITE_${key}`] ?? '')]),
      ),
      'import.meta.env.VITE_DEV_API_PROXY': JSON.stringify(devApiProxy ? '1' : ''),
    },
    // Scan only the app entry; build outputs such as storybook-static must not be crawled.
    optimizeDeps: { entries: ['index.html'] },
    server: {
      host: '127.0.0.1',
      port: 3000,
      strictPort: true,
      // The dev server only needs src/, public/ and the root config files. Watching the generated and
      // evidence folders (thousands of files) made the first start crawl and stalled the initial CSS build.
      watch: {
        ignored: [
          'artifacts',
          'build',
          'e2e',
          'release',
          'scripts',
          'storybook-static',
          'test-infrastructure',
          'visual',
          '.tmp',
        ].map(folder => `${process.cwd().replace(/\\/g, '/')}/${folder}/**`),
      },
      proxy: devApiProxy
        ? Object.fromEntries(
            ['/api', '/generalHub', '/uploads'].map(path => [
              path,
              {
                target: devApiTarget,
                changeOrigin: true,
                secure: false,
                ws: path === '/generalHub',
              },
            ]),
          )
        : undefined,
    },
    preview: { host: '127.0.0.1', port: 4173, strictPort: true },
    build: {
      outDir: process.env.BUILD_PATH || 'build',
      sourcemap: false,
      manifest: 'vite-manifest.json',
      target: ['chrome109', 'edge109', 'firefox115', 'safari15.6'],
      rollupOptions: {
        output: {
          hashCharacters: 'hex',
          // Long-lived vendor chunks: framework code changes far less often than app code, so it stays
          // cached across releases. Chart libraries are deliberately left to Rollup so they stay in the lazy
          // chunks of the pages that draw charts (grouping them here pulled them into the startup bundle).
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (/node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(id))
              return 'vendor-react';
            return undefined;
          },
          entryFileNames: 'static/js/[name].[hash].js',
          chunkFileNames: 'static/js/[name].[hash].js',
          assetFileNames: asset =>
            asset.names.some(name => name.endsWith('.css'))
              ? 'static/css/[name].[hash][extname]'
              : 'static/media/[name].[hash][extname]',
        },
      },
    },
  };
});
