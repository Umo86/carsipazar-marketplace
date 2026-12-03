import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createRequire } from 'node:module'

// createRequire (not a static import): the plugin's ESM build can't dynamic-require
// medusa-config.ts, so it silently falls back to base "/" and 404s panel assets.
const require = createRequire(import.meta.url)
const { mercurDashboardPlugin } = require('@mercurjs/dashboard-sdk/vite')

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Baked into the panel at build time. For a backend-served production build
  // (e.g. Medusa Cloud) set it to the deployed backend origin so API calls are
  // same-origin; it defaults to http://localhost:9000 for development.
  const backendUrl = env.VITE_MERCUR_BACKEND_URL || env.MERCUR_BACKEND_URL
  // PANEL_BASE: the path this panel is served from in the built files. Medusa
  // serves it at the `path` in medusa-config.ts (/seller, /dashboard), which is
  // what the plugin uses. On the live site the panels are static files on their
  // own subdomains, served from the root, so the live .env sets PANEL_BASE=/.
  const panelBase = env.PANEL_BASE
  // Where the admin panel links to the seller panel (the plugin's default is
  // the /seller folder on the same host).
  const vendorUrl = env.PANEL_VENDOR_URL

  return {
    plugins: [
      react(),
      mercurDashboardPlugin({
        medusaConfigPath: '../../packages/api/medusa-config.ts',
        ...(backendUrl ? { backendUrl } : {}),
        ...(vendorUrl ? { vendorUrl } : {}),
      }),
      // Runs after the Mercur plugin, so its base and router basename win.
      ...(panelBase
        ? [
            {
              name: 'carsipazar-panel-base',
              config: () => ({
                base: panelBase,
                define: { __BASE__: JSON.stringify(panelBase) },
              }),
            },
          ]
        : []),
    ],
  }
})
