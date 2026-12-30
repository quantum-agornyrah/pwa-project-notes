import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import vuetify from 'vite-plugin-vuetify';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json';

// The mock API runs on its own port; Vite forwards /api there in both dev
// and preview, so the app can keep fetching same-origin '/api/...'.
const MOCK_API = 'http://localhost:8787';

export default defineConfig({
  server: { proxy: { '/api': MOCK_API } },
  preview: { proxy: { '/api': MOCK_API } },
  // Chapter 8: always know which build a user is running. These become
  // compile-time constants (__APP_VERSION__ / __BUILD_DATE__) available
  // to the app and shown in the PWA internals dialog.
  // Graduation option, once you want a quieter production console:
  //   esbuild: { drop: ['console', 'debugger'] }   ← also silences sw.js logs
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString())
  },
  plugins: [
    vue(),
    vuetify({ autoImport: true }),
    VitePWA({
      registerType: 'prompt', // we control the update prompt in the UI
      strategies: 'injectManifest', // Chapter 6: we own the service worker (src/sw.js)
      srcDir: 'src',
      filename: 'sw.js',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Notes PWA',
        short_name: 'Notes',
        description: 'Offline-first notes app built with Vue and Vuetify',
        theme_color: '#0055c5',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      // globPatterns used to live under `workbox` (generateSW-only). The
      // precache list is still injected into src/sw.js at build time.
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}']
      },
      // Serve the service worker in `npm run dev` too, so Background Sync can
      // be tested without a full build+preview cycle.
      devOptions: {
        enabled: true,
        type: 'module'
      }
    })
  ]
});
