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
// Real people must never get links to localhost: with a Resend key, the three public addresses the emails link to
// must be set and must not point at this machine, otherwise the email provider is NOT registered (one warning, names only).
const isLocalOrMissing = (value: string) => {
  if (!value) return true
  try {
    const host = new URL(value).hostname.replace(/^\[|\]$/g, '').toLowerCase()
    return host === 'localhost' || host.endsWith('.localhost') || host === '0.0.0.0' || host === '::1' || /^127\./.test(host)
  } catch {
    return true
  }
}
const emailLinkProblems = RESEND_API_KEY
  ? [
      ['STOREFRONT_URL', env('STOREFRONT_URL')],
      ['MERCUR_VENDOR_URL', env('MERCUR_VENDOR_URL') || env('VENDOR_URL')],
      ['ADMIN_URL', env('ADMIN_URL')],
    ].filter(([, v]) => isLocalOrMissing(v)).map(([n]) => n)
  : []
if (emailLinkProblems.length) {
  console.warn(
    '[carsipazar] EMAIL IS OFF: RESEND_API_KEY is set, but these settings are missing or point at localhost, so emails would carry broken links: ' +
      emailLinkProblems.join(', ') + '. Set them to the public https addresses and restart.'
  )
}
const emailOn = !emailLinkProblems.length && !!(RESEND_API_KEY || EMAIL_DRY_RUN_DIR)
// Tells the email code (subscribers, retry job) whether the provider really is registered.
process.env.CARSIPAZAR_EMAIL_ACTIVE = emailOn ? '1' : ''
const emailModules = emailOn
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
                replyTo: env('EMAIL_REPLY_TO') || 'CarsiPazar <hello@carsipazar.co.uk>',
                sellerReplyTo: env('EMAIL_SELLER_REPLY_TO') || 'CarsiPazar for sellers <partners@carsipazar.co.uk>',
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
          // STRIPE_AUTO_ONBOARDING=false: no Stripe account is created for a shop until the shop asks for it in its Payouts page.
          onboarding: { enabled: env('STRIPE_AUTO_ONBOARDING').toLowerCase() !== 'false' },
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
              // CarsiPazar wrapper around the connector's provider (same provider id, pp_stripe-connector_stripe):
              // the card is charged when the order is placed; each shop is paid after it dispatches.
              // See src/modules/stripe-payment/service.ts.
              resolve: './src/modules/stripe-payment',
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
              // CarsiPazar wrapper around the connector's provider (same provider id, pop_stripe-connect_stripe):
              // shops' accounts ask for the transfers capability only, and a shop is only paid while Stripe says
              // transfers are active. See src/modules/stripe-payout/service.ts.
              resolve: './src/modules/stripe-payout',
              id: 'stripe',
              options: {
                apiKey: STRIPE_SECRET_KEY,
                webhookSecret: STRIPE_SELLERS_WEBHOOK_SECRET,
                manualPayouts: true,
                // A transfers-only account never has charges_enabled, so that check is off and the
                // "transfers" capability must be active instead (these are also the provider's own defaults).
                accountValidation: { chargesEnabled: false, requiredCapabilities: ['transfers'] },
              },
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

// ---------- Redis for events, workflows, locks, cache and sessions (opt-in) ----------
// Off unless USE_REDIS=true AND REDIS_URL is set. Then (Medusa's production setup, as in Mercur's self-host guide):
//   projectConfig.redisUrl  -> sessions in Redis, and (through withMercur) the caching module on Redis, prefix "mercur:"
//   event bus               -> @medusajs/medusa/event-bus-redis    (queued events survive an API restart)
//   workflow engine         -> @medusajs/medusa/workflow-engine-redis
//   locking                 -> @medusajs/medusa/locking with the locking-redis provider
// REDIS_URL alone changes nothing (as before). See deploy/EMAIL-SETUP.md / the deploy notes before switching it on.
const REDIS_URL = env('REDIS_URL')
const redisOn = env('USE_REDIS').toLowerCase() === 'true' && !!REDIS_URL
if (env('USE_REDIS').toLowerCase() === 'true' && !REDIS_URL) {
  console.warn('[carsipazar] USE_REDIS=true is ignored: REDIS_URL is not set.')
}
const redisModules = redisOn
  ? [
      { resolve: '@medusajs/medusa/event-bus-redis', options: { redisUrl: REDIS_URL } },
      { resolve: '@medusajs/medusa/workflow-engine-redis', options: { redis: { redisUrl: REDIS_URL } } },
      {
        resolve: '@medusajs/medusa/locking',
        options: {
          providers: [{ resolve: '@medusajs/medusa/locking-redis', id: 'locking-redis', is_default: true, options: { redisUrl: REDIS_URL } }],
        },
      },
    ]
  : []

// ---------- Auto-translation (AI) ----------
// TRANSLATE_PROVIDER = anthropic | openai | fake, plus the matching key (ANTHROPIC_API_KEY / OPENAI_API_KEY).
// Nothing to register: the subscriber (src/subscribers/auto-translate.ts) and the job (src/jobs/auto-translate.ts) are loaded
// by Medusa and do nothing while this is off. One line at start-up says which. Never prints a value. See deploy/TRANSLATION-SETUP.md.
{
  const provider = env('TRANSLATE_PROVIDER').toLowerCase()
  const keyName = provider === 'anthropic' ? 'ANTHROPIC_API_KEY' : provider === 'openai' ? 'OPENAI_API_KEY' : ''
  if (provider === 'fake') console.log('[carsipazar] auto-translation is ON with the fake provider (tests only)')
  else if ((provider === 'anthropic' || provider === 'openai') && env(keyName)) {
    console.log(`[carsipazar] auto-translation is ON (provider ${provider}, model ${env('TRANSLATE_MODEL') || 'default'})`)
  } else if (provider) {
    console.warn(`[carsipazar] auto-translation is OFF: ${provider === 'anthropic' || provider === 'openai' ? `${keyName} is empty` : 'TRANSLATE_PROVIDER must be anthropic, openai or fake'}`)
  } else console.log('[carsipazar] auto-translation is OFF (TRANSLATE_PROVIDER not set)')
}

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
    ...(redisOn ? { redisUrl: REDIS_URL } : {}),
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
    ...redisModules,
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
