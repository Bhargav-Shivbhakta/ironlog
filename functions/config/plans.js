'use strict';
// Server configuration that is NOT secret. Changing a plan, cap, model or price is a config edit, not a release logic change.
// Bundles: b = Body, d = Day, h = Home. "Everything" = all three. Today is free. (docs/security/ENTITLEMENTS.md §2)

const BUNDLES = Object.freeze(['b', 'd', 'h']);

// Which bundles a store/Paddle product grants. Product ids come from env (PRODUCT_MAP JSON) in production; these are the
// logical names the real ids map to. Never trust a client-sent product id: the id comes from the signed provider event.
const PRODUCT_BUNDLES = Object.freeze({
  body: ['b'], day: ['d'], home: ['h'], everything: ['b', 'd', 'h'],
});

const GRACE_DAYS = Object.freeze({ paddle: 7, apple: 16, google: 7 }); // store values are what we ask the store to grant: check in console
const CLAIM_MAX_AHEAD_SEC = 7 * 86400;
const TRIAL = Object.freeze({ days: 14, bundles: BUNDLES });

// AI caps per person (docs/architecture/10-ai.md 10.5; owner decides OD-5). A label photo counts as 3 calls.
const AI_CAPS = Object.freeze({
  free: { day: 0, month: 0, costUsdMonth: 0 },
  trial: { day: 10, month: 60, costUsdMonth: 1 },
  paid: { day: 20, month: 200, costUsdMonth: 2 },
});
const BURST = Object.freeze({ perMinute: 5, duplicateWindowSec: 10 });

// Models and prices (USD per million tokens). Verified 2026-12-17 against platform.claude.com/docs/en/models/overview
// (Haiku 5.5 from $0.10 in / $0.50 out; Sonnet 5.5 $2 / $10). Cache read = 10 % of input on Haiku, 5 % on Sonnet 5.5;
// cache write (5 min) = 1.25 x input. Re-check before launch: prices and ids are the first thing that drifts.
const MODELS = Object.freeze({
  haiku: { id: 'claude-haiku-5-5', in: 0.10, out: 0.50, cacheRead: 0.01, cacheWrite: 0.125 },
  sonnet: { id: 'claude-sonnet-5-5', in: 2.0, out: 10.0, cacheRead: 0.10, cacheWrite: 2.5 },
});
const ANTHROPIC = Object.freeze({ url: 'https://api.anthropic.com/v1/messages', version: '2023-06-01', timeoutMs: 30000 });

// Rate limits per person per function group (docs/architecture/08-server.md 8.2). window in seconds.
const LIMITS = Object.freeze({
  ai: { limit: 5, windowSec: 60 },
  push: { limit: 20, windowSec: 86400 },
  export: { limit: 2, windowSec: 7 * 86400 },
  deletion: { limit: 3, windowSec: 86400 },
  revoke: { limit: 5, windowSec: 86400 },
  billingPortal: { limit: 10, windowSec: 86400 },
  bank: { limit: 30, windowSec: 3600 },
  health: { limit: 30, windowSec: 3600 },
  food: { limit: 60, windowSec: 60 },
  maps: { limit: 30, windowSec: 60 },
  weather: { limit: 30, windowSec: 60 },
  receipt: { limit: 10, windowSec: 3600 },
  invite: { limit: 5, windowSec: 86400 },
  circle: { limit: 10, windowSec: 86400 },
  sharing: { limit: 60, windowSec: 3600 },
  report: { limit: 10, windowSec: 86400 },
  block: { limit: 20, windowSec: 86400 },
  byok: { limit: 20, windowSec: 3600 },
  ingestBurst: { limit: 12, windowSec: 60 },  // requests per minute per ingest token (the Shortcut sends a few a day)
  ingest: { limit: 1000, windowSec: 86400 }, // samples per day per ingest token
});

const DEGRADE = Object.freeze({ alert: 1.5, pauseSignups: 2, aiOff: 3, readOnly: 5 }); // x expected daily spend (8.7)
const LIMITS_PAYLOAD_BYTES = 32 * 1024;
const IMAGE_MAX_BYTES = 1.5 * 1024 * 1024;

module.exports = { BUNDLES, PRODUCT_BUNDLES, GRACE_DAYS, CLAIM_MAX_AHEAD_SEC, TRIAL, AI_CAPS, BURST, MODELS, ANTHROPIC, LIMITS, DEGRADE, LIMITS_PAYLOAD_BYTES, IMAGE_MAX_BYTES };
