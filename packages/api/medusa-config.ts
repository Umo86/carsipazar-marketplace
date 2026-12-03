import { loadEnv } from '@medusajs/framework/utils'
import { withMercur } from '@mercurjs/core'
import fs from 'fs'
import path from 'path'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

const env = (name: string) => (process.env[name] || '').trim()

// ---------- Email (Resend) ----------
// RESEND_API_KEY set      -> emails go out through Resend.
// EMAIL_DRY_RUN_DIR set   -> (no key) every email is written to that folder instead; local testing only.
// neither                 -> no email provider at all; the API behaves as before and email subscribers skip.
const RESEND_API_KEY = env('RESEND_API_KEY')
const EMAIL_DRY_RUN_DIR = env('EMAIL_DRY_RUN_DIR')
const emailModules = RESEND_API_KEY || EMAIL_DRY_RUN_DIR
  ? [
      {
        resolve: '@medusajs/medusa/notification',
        options: {
          providers: [
            // Medusa's default in-app feed provider, kept so admin feed notifications still work.
            {
              resolve: '@medusajs/medusa/notification-local',
              id: 'local',
              options: { name: 'Local Notification Provider', channels: ['feed'] },
            },
            {
              resolve: './src/modules/email-notification',
              id: 'email',
              options: {
                channels: ['email'],
                apiKey: RESEND_API_KEY || undefined,
                from: env('EMAIL_FROM') || 'CarsiPazar <orders@carsipazar.co.uk>',
                replyTo: env('EMAIL_REPLY_TO') || undefined,
                dryRunDir: RESEND_API_KEY ? undefined : EMAIL_DRY_RUN_DIR,
              },
            },
          ],
        },
      },
    ]
  : []

// ---------- Card payments (Mercur Stripe connector) ----------
// Registered only when all three Stripe settings are present. Without them the API boots, migrates and
// serves exactly as before (manual payment only). After adding them: `bunx medusa db:migrate`, rebuild
// the API and both dashboards, restart. See deploy/STRIPE-SETUP.md.
const STRIPE_SECRET_KEY = env('STRIPE_SECRET_KEY')
const STRIPE_OPERATOR_WEBHOOK_SECRET = env('STRIPE_OPERATOR_WEBHOOK_SECRET')
const STRIPE_SELLERS_WEBHOOK_SECRET = env('STRIPE_SELLERS_WEBHOOK_SECRET')
const stripeSettingsPresent = [STRIPE_SECRET_KEY, STRIPE_OPERATOR_WEBHOOK_SECRET, STRIPE_SELLERS_WEBHOOK_SECRET].filter(Boolean).length
const stripeEnabled = stripeSettingsPresent === 3
if (stripeSettingsPresent > 0 && !stripeEnabled) {
  // Names only, never values.
  console.warn(
    '[carsipazar] Stripe is OFF: it needs STRIPE_SECRET_KEY, STRIPE_OPERATOR_WEBHOOK_SECRET and STRIPE_SELLERS_WEBHOOK_SECRET; missing: ' +
      ['STRIPE_SECRET_KEY', 'STRIPE_OPERATOR_WEBHOOK_SECRET', 'STRIPE_SELLERS_WEBHOOK_SECRET'].filter((n) => !env(n)).join(', ')
  )
}
// Public origins. MERCUR_VENDOR_URL already exists in this project (vendor panel URL incl. /seller).
const VENDOR_URL = (env('MERCUR_VENDOR_URL') || env('VENDOR_URL') || 'http://localhost:9000/seller').replace(/\/+$/, '')
const BACKEND_URL = (env('BACKEND_URL') || 'http://localhost:9000').replace(/\/+$/, '')

const stripePlugins = stripeEnabled
  ? [
      {
        resolve: '@mercurjs/stripe-connector-plugin',
        options: {
          apiKey: STRIPE_SECRET_KEY,
          webhookSecret: STRIPE_SELLERS_WEBHOOK_SECRET,
          settlements: { mode: 'plugin' },
          ...(env('STRIPE_ALERT_EMAIL')
            ? { alerting: { technicalEmail: env('STRIPE_ALERT_EMAIL'), from: env('EMAIL_FROM') || 'CarsiPazar <orders@carsipazar.co.uk>' } }
            : {}),
        },
      },
    ]
  : []
const stripeModules = stripeEnabled
  ? [
      {
        resolve: '@medusajs/medusa/payment',
        options: {
          providers: [
            {
              resolve: '@mercurjs/stripe-connector-plugin/providers/payment-stripe',
              id: 'stripe',
              options: { apiKey: STRIPE_SECRET_KEY, webhookSecret: STRIPE_OPERATOR_WEBHOOK_SECRET },
            },
          ],
        },
      },
      {
        resolve: '@mercurjs/core/modules/payout',
        options: {
          providers: [
            {
              resolve: '@mercurjs/stripe-connector-plugin/providers/payout-stripe-connect',
              id: 'stripe',
              options: { apiKey: STRIPE_SECRET_KEY, webhookSecret: STRIPE_SELLERS_WEBHOOK_SECRET, manualPayouts: true },
            },
          ],
          onboarding: {
            returnUrl: `${VENDOR_URL}/stripe`,
            refreshBaseUrl: BACKEND_URL,
          },
        },
      },
    ]
  : []

// Resolves where a dashboard app lives:
// - in the source tree (development): ../../apps/<name>
// - in the production build artifact: hosts that deploy only `.medusa/server` (for example
//   Medusa Cloud) get the panels bundled into ./dashboards/<name> by
//   scripts/bundle-dashboards.mjs during `build`. The compiled config runs from the
//   artifact root, so __dirname points there.
const dashboardAppDir = (name: string) => {
  const bundled = path.join(__dirname, 'dashboards', name)
  return fs.existsSync(bundled) ? bundled : path.join(__dirname, `../../apps/${name}`)
}

module.exports = withMercur({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      vendorCors: process.env.VENDOR_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET || "supersecret",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret",
    }
  },
  featureFlags: {
    seller_registration: true
  },
  plugins: [...stripePlugins],
  modules: [
    ...emailModules,
    ...stripeModules,
    {
      resolve: '@mercurjs/core/modules/admin-ui',
      options: {
        appDir: dashboardAppDir('admin'),
        path: '/dashboard',
      }
    },
    {
      resolve: '@mercurjs/core/modules/vendor-ui',
      options: {
        appDir: dashboardAppDir('vendor'),
        path: '/seller',
      }
    },
    {
      resolve: '@medusajs/medusa/file',
      options: {
        providers: [
          {
            resolve: '@medusajs/medusa/file-local',
            id: 'local',
            options: {
              // The local provider bakes this into every uploaded file URL.
              // It must be the publicly reachable origin in production, or
              // images resolve to localhost and render broken.
              backend_url: process.env.FILE_BACKEND_URL || 'http://localhost:9000/static',
            },
          },
        ],
      },
    },
  ],
})
