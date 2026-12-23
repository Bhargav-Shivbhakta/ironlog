// Made-up data for local checks (?demo on localhost). Never in the release build.
const day = 86400000;
export function demoBackend() {
  const now = Date.now(); const iso = (n) => new Date(now - n * day).toISOString().slice(0, 10);
  let version = 3; let config = { variant: 'mix', signup: 'waitlist', abTest: { variants: ['mix', 'c3'], split: [50, 50] }, copy: { 'c2-hero-playground': { headline: 'Say “milk”.' } }, prices: { app: { amount: '$3', note: 'a month' } } };
  const history = new Map([[3, config], [2, { ...config, variant: 'c2' }], [1, { ...config, variant: 'c3' }]]);
  const flags = [['killSwitch.ai', 'Kill switches', 'Stop all AI', 'When on, no request uses our AI key. The apps answer with their built-in rules.', true], ['killSwitch.signups', 'Kill switches', 'Stop new sign-ups', 'When on, the server refuses new accounts. Signing in still works.', true], ['skinAi', 'Features', 'Skin photo AI', 'Lets people use AI to read labels and compare skin photos.', false], ['adapters.openfoodfacts.enabled', 'Outside services', 'Open Food Facts', 'Food search and barcodes.', false], ['adapters.stripe.enabled', 'Outside services', 'Pledge money stakes', 'Money stakes need written approval and a lawyer first. The site can only turn this off.', true]]
    .map(([id, group, label, help, danger]) => ({ id, group, label, help, danger, lock: id === 'adapters.stripe.enabled' ? 'on' : null, value: false }));
  let budget = { dayUsd: 40, monthUsd: 600, expectedDayUsd: 10 }; let support = null; const log = [];
  let fresh = now; let onChange = () => {}; let user = { email: 'owner@example.com', admin: true };
  // made-up counts for the last 7 days (newest first); made-up addresses on a reserved test domain
  const days = Array.from({ length: 7 }, (_, i) => ({ day: iso(i), variants: { c3: { views: [170, 168, 171, 169, 170, 169, 170][i], signups: [11, 10, 12, 9, 11, 10, 11][i] }, mix: { views: [172, 171, 173, 172, 172, 172, 172][i], signups: [9, 8, 10, 8, 9, 8, 9][i] } } }));
  const waitlist = ['robin', 'ash', 'kit', 'sky', 'lee', 'noor', 'jo', 'remy'].map((n, i) => ({ id: (i.toString(16) + 'a').repeat(32), email: `${n}@example.test`, variant: i % 3 ? 'mix' : 'c3', first: now - (i * 7 + 1) * 3600e3, last: now - (i * 7 + 1) * 3600e3 + (i % 4 ? 0 : 1800e3) }));
  const fail = (code) => { throw Object.assign(new Error(code), { code, details: {} }); };
  const add = (action, target, before, after) => log.unshift({ at: Date.now(), by: 'demo-admin', action, target, before, after });
  const publish = (next, base) => { if (base !== version) fail('call.inFlight'); const previous = version; add('setLanding', 'site/landing', config, next); config = structuredClone(next); history.set(++version, config); history.delete(version - 10); return { version, previous }; };
  const sections_ = {
    landing: () => ({ config, version, versions: [...history.keys()].sort((a, b) => b - a).slice(0, 10).map((v) => ({ version: v, at: now - (version - v) * day, variant: history.get(v).variant })), counters: { mix: { views: 1204, signups: 61 }, c3: { views: 1187, signups: 74 } }, days }),
    flags: () => ({ flags }),
    costs: () => ({ dayUsd: 6.2, monthUsd: 128.4, budget, degradeStep: 0, aiStopped: false, auto: null, perPerson: { ai: { free: { day: 0, month: 0, costUsdMonth: 0, costUsdDay: 0 }, trial: { day: 10, month: 60, costUsdMonth: 1, costUsdDay: 0.25 }, paid: { day: 20, month: 200, costUsdMonth: 2, costUsdDay: 0.5 } }, voice: { free: { day: 0 }, trial: { day: 15 }, paid: { day: 30 } } }, firestore: { reads: { current: 12400, baseline: 9800, at: now, anomaly: false }, writes: { current: 2100, baseline: 1900, at: now, anomaly: false } } }),
    health: () => ({ features: { since: iso(29), top: [['open.today', 4210], ['open.grocery', 1893], ['open.todo', 1207], ['open.diet', 954], ['open.grocery-shop', 611], ['open.chores', 402], ['open.settings', 133]].map(([name, count]) => ({ name, count })) }, uptime: { at: now, results: { site: { ok: true }, aiRun: { ok: true }, firestore: { ok: true }, requestExport: { ok: false } }, streak: { requestExport: 2 } }, backups: [0, 1, 2].map((n) => ({ day: iso(n), startedAt: now - n * day, counts: { top: { users: 1240 - n * 9, households: 610, entitlements: 388 } } })), errors: [{ id: 'a', kind: 'error', door: 'diet', v: 'r1a2b3c4', count: 14, last: now - 3600e3, message: 'Cannot read properties of undefined (reading “items”)', route: 'diet/plan', browser: 'safari-mobile', frames: ['render chunk-AB12CD34.js:1'] }] }),
    users: () => ({ at: now, total: 1240, active30: 812, activeHouseholds: 396, signups: Array.from({ length: 30 }, (_, i) => ({ day: iso(29 - i), count: (i * 7) % 23 + 3 })), plans: { free: 852, trial: 143, everything: 171, body: 41, home: 33 }, truncated: false }),
    support: () => ({ support }), log: () => ({ entries: log }),
  };
  // made-up community posts waiting for review
  const posts = [{ kind: 'routines', id: 'r1', state: 'pending', at: now - 2 * day, title: 'Simple night', product: '', stars: 0, text: '', by: 'Sam', parts: [{ part: 'pm', steps: ['Cleanser', 'Moisturiser'] }], reasons: [] },
    { kind: 'reviews', id: 'v1', state: 'live', at: now - day, title: '', product: 'Gentle gel cleanser', stars: 2, text: 'Left my skin feeling tight.', by: '', parts: [], reasons: ['spam'] }];
  const openReports = new Map();
  const api = {
    communityQueue: () => ({ items: posts.filter((p) => p.state === 'pending' || p.reasons.length) }),
    communityReview: (d) => {
      const p = posts.find((x) => x.id === d.id); if (!p) fail('not.found');
      const previous = p.state; p.state = d.to; let cleared = [];
      if (d.restore && d.restore.length) p.reasons = openReports.get(p.id) || []; else if (p.reasons.length) { openReports.set(p.id, p.reasons); cleared = p.reasons.map((_, i) => `${p.id}_${i}`); p.reasons = []; }
      add('communityReview', `${d.kind}/${d.id}`, previous, d.to); return { previous, cleared };
    },
    getStats: (d) => (d.section === 'user' ? (add('lookupUser', d.uid, null, null), d.uid === 'nobody' ? { found: false } : { found: true, created: iso(40), lastActive: iso(1), disabled: false, emailVerified: true, admin: false, plan: 'everything', planUntil: iso(-20), trialUsed: true, inHousehold: true, deletionPending: false }) : sections_[d.section]()),
    setLanding: (d) => publish(d.config, d.baseVersion), restoreLanding: (d) => { if (!history.has(d.version)) fail('not.found'); return publish(history.get(d.version), d.baseVersion); },
    setFlag: (d) => { const f = flags.find((x) => x.id === d.flag); add('setFlag', d.flag, f.value, d.value); f.value = d.value; return {}; },
    setBudget: (d) => { add('setBudget', 'config/flags.aiBudget', budget, d); budget = d; return {}; },
    waitlistList: () => { add('waitlistList', 'waitlist', null, { count: waitlist.length }); return { items: waitlist, total: waitlist.length, truncated: false }; },
    waitlistDelete: (d) => { const i = waitlist.findIndex((x) => x.id === d.id); if (i < 0) fail('not.found'); waitlist.splice(i, 1); add('waitlistDelete', `waitlist/${d.id}`, null, null); return { removed: d.id }; },
    setSupport: (d) => { add('setSupport', 'site/support', support, d); support = d; return d; },
  };
  return {
    onChange(cb) { onChange = cb; cb(user); },
    async signIn(email, password) { if (password === 'wrong') fail('auth'); user = { email, admin: !email.startsWith('plain') }; fresh = Date.now(); onChange(user); },
    async reauth(password) { if (password === 'wrong') fail('auth'); fresh = Date.now(); },
    async signOut() { user = null; onChange(null); },
    // ?stale: the sign-in is older than 10 minutes, so the first call asks for the password
    async call(name, data) { if (/[?&]stale\b/.test(location.search) && fresh === now) fail('auth.recentLogin'); return structuredClone(api[name](structuredClone(data))); },
  };
}
