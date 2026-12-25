'use strict';
// Server configuration that is NOT secret. Changing a plan, cap, model or price is a config edit, not a release logic change.
// Bundles: b = Body, d = Day, h = Home. "Everything" = all three. Today is free. (docs/security/ENTITLEMENTS.md §2)

const IMAGE_MAX_BYTES_C = 1.5 * 1024 * 1024;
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
// costUsdDay: a per-person spend cap for one day (launch builder B 2026-12-22, OP-8), so one account cannot use a month's money in an hour.
const AI_CAPS = Object.freeze({
  free: { day: 0, month: 0, costUsdMonth: 0, costUsdDay: 0 },
  trial: { day: 10, month: 60, costUsdMonth: 1, costUsdDay: 0.25 },
  paid: { day: 20, month: 200, costUsdMonth: 2, costUsdDay: 0.5 },
});
// Spend on OUR AI key across everyone (ops/spend.js; a person's own key is never counted). Placeholders for the CEO to set; override without a
// deploy in config/flags.aiBudget {dayUsd, monthUsd, expectedDayUsd}. The kill switch (config/flags.killSwitch.ai) is set automatically at
// dayUsd or monthUsd; the degrade ladder (DEGRADE below, multiples of expectedDayUsd) is stepped automatically, and both clear by themselves
// the next day (month) only if they were set automatically. shards: counters written in parallel (one Firestore document takes ~1 write a second).
const AI_GLOBAL = Object.freeze({ dayUsd: 40, monthUsd: 600, expectedDayUsd: 10, shards: 10 });
// Operations (ops/*.js): backups, the Firestore anomaly alert, error reports, uptime. Values the CEO may change; none is secret.
const OPS = Object.freeze({
  backup: { keepDays: 30, prefix: 'daily' },
  // an hour's reads or writes above `factor` x the median hour of the last 7 days AND above the floor is an anomaly (config/flags.firestoreAlert overrides)
  firestore: { factor: 3, floorReads: 200000, floorWrites: 40000, baselineDays: 7 },
  clientError: { maxBytes: 8192, perClientHour: 20, perInstanceMinute: 120, keepDays: 30 },
  uptime: { timeoutMs: 10000, failRuns: 2, callables: ['aiRun', 'foodSearch', 'myCircles', 'registerPush', 'requestExport', 'startTrial'] },
  alertEveryMin: 60,
});
// Voice: a unit is about one minute of speech (256 KB of compressed audio), so a long clip costs more than a short one. Provider docs read 2026-12-17: https://developers.openai.com/api/docs/api-reference/audio/createTranscription
const VOICE_CAPS = Object.freeze({ free: { day: 0, month: 0 }, trial: { day: 15, month: 90 }, paid: { day: 30, month: 300 } });
const VOICE = Object.freeze({ url: 'https://api.openai.com/v1/audio/transcriptions', model: 'gpt-transcribe', maxBytes: 5 * 1024 * 1024, unitBytes: 256 * 1024, timeoutMs: 45000 });
// Files: attachments (Notes, To-Do) and chore photos live in the bucket under users/{uid}/ or households/{hid}/; the server signs every upload and download.
const FILES = Object.freeze({ attachMaxBytes: 4 * 1024 * 1024, proofMaxBytes: IMAGE_MAX_BYTES_C, sealedMaxBytes: 3 * 1024 * 1024, quotaBytes: 250 * 1024 * 1024, urlTtlSec: 600 });
// Links: a clinician link or a helper link lasts at most this long, and a clinician bundle is at most this big (sealed bytes, base64 on the wire).
const LINKS = Object.freeze({ skinMaxDays: 30, skinDefaultDays: 7, skinMaxBytes: 6 * 1024 * 1024, skinMaxOpens: 100, helperMaxDays: 90, helperMaxChores: 60, helperMaxLive: 10 });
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
  notify: { limit: 30, windowSec: 3600 },       // notifyMember sends an hour per sender
  byok: { limit: 20, windowSec: 3600 },
  ingestBurst: { limit: 12, windowSec: 60 },  // requests per minute per ingest token (the Shortcut sends a few a day)
  ingest: { limit: 1000, windowSec: 86400 }, // samples per day per ingest token
  files: { limit: 60, windowSec: 3600 },       // uploads, downloads and removals of attachments and chore photos
  voice: { limit: 20, windowSec: 3600 },       // transcriptions an hour
  share: { limit: 10, windowSec: 86400 },      // clinician links created a day
  helper: { limit: 20, windowSec: 86400 },     // helper links created or stopped a day
  public: { limit: 30, windowSec: 60 },        // reads of a public link page (per link): helper page, clinician page
  calendarPublicIp: { limit: 60, windowSec: 60 },   // calendarPublic (booking, poll, .ics feed pages) per caller IP hash a minute (launch audit B8)
  calendarPublicLink: { limit: 30, windowSec: 60 }, // the same, per link a minute, across all callers (a calendar app polls a feed far less often)
  waitlistIp: { limit: 20, windowSec: 3600 },       // the landing waitlist, join and leave together, per caller IP hash an hour (ops/landing.js)
});

const DEGRADE = Object.freeze({ alert: 1.5, pauseSignups: 2, aiOff: 3, readOnly: 5 }); // x expected daily spend (8.7)
const LIMITS_PAYLOAD_BYTES = 32 * 1024;
const IMAGE_MAX_BYTES = IMAGE_MAX_BYTES_C;

// Free lookups that cost us money per call: a daily cap per account, and per caller IP a minute and a daily limit (lib/limit.js lookup).
// An IP can hold a household or an office, so its limits are a few times one account's. The minute window per account is LIMITS[group].
const LOOKUP_CAPS = Object.freeze({
  food: { day: 500, ipMinute: 150, ipDay: 3000 },
  maps: { day: 200, ipMinute: 90, ipDay: 1500 },
  weather: { day: 300, ipMinute: 90, ipDay: 2000 },
});
module.exports = { LOOKUP_CAPS, BUNDLES, PRODUCT_BUNDLES, GRACE_DAYS, CLAIM_MAX_AHEAD_SEC, TRIAL, AI_CAPS, AI_GLOBAL, OPS, VOICE_CAPS, VOICE, FILES, LINKS, BURST, MODELS, ANTHROPIC, LIMITS, DEGRADE, LIMITS_PAYLOAD_BYTES, IMAGE_MAX_BYTES };
