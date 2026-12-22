'use strict';
// Function groups: memory, time-out, instance caps, and WHICH secrets each group may read (least privilege; docs 08-server §Limits).
// Create every secret named here before the first deploy (value "off" while a service has no key yet; see README "Switching on").
// Firestore database location: nam5 (US multi-region), confirmed by the CEO 2026-12-17. Functions run in us-central1, the region inside nam5.
// Functions must sit in the database's region: set this to the real one (Firebase console > Firestore > Data) before the first deploy.
const REGION = 'us-central1';
const ENC = ['ENC_KEY_1', 'ENC_KEY_2', 'ENC_CURRENT_KID'];
const SECRETS = {
  pledge: ['STRIPE_SECRET_KEY', 'STRAVA_CLIENT_ID', 'STRAVA_CLIENT_SECRET', 'STRAVA_REDIRECT_URI', ...ENC],     // money stakes (off until approved) and Strava
  core: [],
  ai: ['ANTHROPIC_API_KEY', 'AI_TOOL_CHOICE', ...ENC],
  billing: ['PADDLE_WEBHOOK_SECRET', 'PADDLE_API_KEY', 'PADDLE_ENV', 'PADDLE_PRICE_MAP', 'PADDLE_TOLERANCE_SEC',
    'APPLE_BUNDLE_ID', 'APPLE_ENV', 'APPLE_ISSUER_ID', 'APPLE_KEY_ID', 'APPLE_PRIVATE_KEY', 'APPLE_PRODUCT_MAP', 'APPLE_ROOT_SHA256',
    'GOOGLE_PACKAGE_NAME', 'GOOGLE_PRODUCT_MAP', 'GOOGLE_PUSH_AUDIENCE', 'GOOGLE_PUSH_SA'],
  push: ['FCM_PROJECT_ID', 'REMINDER_SHARDS', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT', 'RESEND_API_KEY', 'MAIL_FROM'],      // mail: the daily brief (push/daily.js)
  bank: ['PLAID_CLIENT_ID', 'PLAID_SECRET', 'PLAID_WEBHOOK_URL', 'TL_CLIENT_ID', 'TL_CLIENT_SECRET', 'TL_REDIRECT_URI', 'TL_PROVIDERS', ...ENC],
  health: ['JUNCTION_API_KEY', 'JUNCTION_WEBHOOK_SECRET', 'TERRA_API_KEY', 'TERRA_DEV_ID', 'TERRA_SIGNING_SECRET', 'TERRA_BASE'],
  lookups: ['FS_CLIENT_ID', 'FS_CLIENT_SECRET', 'FS_SCOPE', 'FS_SEARCH_PATH', 'OFF_CONTACT', 'MAPBOX_TOKEN', 'OPEN_METEO_API_KEY', 'OPEN_METEO_BASE'],
  rights: ['RESEND_API_KEY', 'MAIL_FROM', 'PADDLE_API_KEY', 'PADDLE_ENV'],     // Paddle: account deletion cancels the web plan first (billing/paddle.js cancelForDeletion)
  files: ['VOICE_API_KEY', 'HELPER_SIGNING_KEY'],
  grocery: ['KROGER_CLIENT_ID', 'KROGER_CLIENT_SECRET', 'KROGER_REDIRECT_URI', 'KROGER_BASE', 'ANTHROPIC_API_KEY', ...ENC],
  // calendar: the outside accounts; it also reads (never uses) the other services' keys to tell the app what is switched on
  calendar: ['GOOGLE_CAL_CLIENT_ID', 'GOOGLE_CAL_CLIENT_SECRET', 'MS_CAL_CLIENT_ID', 'MS_CAL_CLIENT_SECRET', 'CALENDAR_REDIRECT_URI', 'ANTHROPIC_API_KEY', 'MAPBOX_TOKEN', 'VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'RESEND_API_KEY', 'MAIL_FROM', ...ENC],
};
const OPTIONS = {   // per group: runtime options (instance caps stop a runaway bill: a bug cannot scale without limit)
  pledge: { memory: '256MiB', timeoutSeconds: 60, concurrency: 20, maxInstances: 5 },
  core: { memory: '256MiB', timeoutSeconds: 30, concurrency: 80, maxInstances: 20 },
  ai: { memory: '512MiB', timeoutSeconds: 60, concurrency: 40, maxInstances: 20 },
  billing: { memory: '256MiB', timeoutSeconds: 30, concurrency: 80, maxInstances: 10 },
  push: { memory: '256MiB', timeoutSeconds: 30, concurrency: 80, maxInstances: 20 },
  bank: { memory: '256MiB', timeoutSeconds: 60, concurrency: 20, maxInstances: 10 },
  health: { memory: '256MiB', timeoutSeconds: 30, concurrency: 40, maxInstances: 10 },
  lookups: { memory: '256MiB', timeoutSeconds: 30, concurrency: 80, maxInstances: 10 },
  rights: { memory: '1GiB', timeoutSeconds: 540, concurrency: 1, maxInstances: 5 },
  files: { memory: '512MiB', timeoutSeconds: 60, concurrency: 20, maxInstances: 10 },
  grocery: { memory: '256MiB', timeoutSeconds: 60, concurrency: 40, maxInstances: 10 },
  calendar: { memory: '256MiB', timeoutSeconds: 60, concurrency: 40, maxInstances: 10 },
};
// ops: backups, AI spend watch, Firestore anomaly alert, error reports, uptime (ops/*.js). OPS_ALERT_EMAIL = the CEO's address for alerts;
// BACKUP_BUCKET = the private US bucket name (no gs://); SITE_URL = https://<production domain> for the uptime check; ERROR_SALT = any long
// random text (error reports key their rate limit on a salted, daily hash of the address, never the address). Each may be "off".
SECRETS.ops = ['RESEND_API_KEY', 'MAIL_FROM', 'OPS_ALERT_EMAIL', 'BACKUP_BUCKET', 'SITE_URL', 'ERROR_SALT'];
OPTIONS.ops = { memory: '256MiB', timeoutSeconds: 120, concurrency: 20, maxInstances: 3 };
// the admin website's callables (admin/): Firestore and Auth only, so no provider key is bound to them
SECRETS.site = [];
OPTIONS.site = { memory: '256MiB', timeoutSeconds: 120, concurrency: 5, maxInstances: 2 };
SECRETS.admin = [...new Set(Object.values(SECRETS).flat())];   // adapterSelfTest may touch every provider
OPTIONS.admin = { memory: '256MiB', timeoutSeconds: 60, concurrency: 5, maxInstances: 2 };

// Warm instances. A cold start is the first request after idle: Node boot + firebase-functions (~150 ms here) + firebase-admin and the
// Firestore connection (first request, ~1 s+ on a real instance); the budget is p95 <= 300 ms (docs/DONE.md section 3, S rules).
// OFF until deploy: nothing below is applied unless HUB_WARM=on is set when `firebase deploy` runs (put `HUB_WARM=on` in functions/.env.<project>
// or export it in the shell). Each warm instance is billed while idle, so only the calls a person waits on while using the app are listed;
// value = minInstances. Webhooks, schedules, queues and slow calls (aiRun, receiptRead, bank, exports) are not here on purpose.
const WARM = process.env.HUB_WARM === 'on';
const HOT = { myCircles: 1, createHousehold: 1, joinHousehold: 1, foodSearch: 1, foodBarcode: 1, weatherForecast: 1, healthWidget: 1, registerPush: 1, startTrial: 1 };
const warmOf = (name) => (WARM && HOT[name] ? { minInstances: HOT[name] } : {});
module.exports = { REGION, SECRETS, OPTIONS, ENC, HOT, WARM, warmOf };
