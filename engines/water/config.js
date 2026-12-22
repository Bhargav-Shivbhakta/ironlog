// Every number of the Water engine, with where it comes from. A structure test fails if one of these appears as a literal elsewhere.
export const OZ_ML = 29.5735;                                  // assets/app.js OZ_ML
export const DEFAULTS = {                                      // assets/app.js WATER_BASE, button names and sizes from design/widgets/water.html
  unit: 'ml', ncup: 'Glass', cup: 250, nbottle: 'Bottle', bottle: 500, nthird: 'Mug', third: 300,
  start: '07:00', end: '22:00', rem: true, match: true, notif: false, snooze: 15, every: 2, repeat: true, pace: true,
  showPlan: true, showChart: true, showPattern: true, showStreak: true, anim: true,      // the live "What to show" switches
  auto: {}, pantryProduct: null, weatherGoal: false, healthImport: false, cafLimit: 0, challengeDays: 5,                   // both off until the server adapter has its key (CEO 2026-12-17: only keys and toggles left)
};
export const NEUTRAL_GOAL = 2000;                              // CEO 2026-12-17: the personal target lives in private Firestore; with none, a neutral default
export const RULES = {
  paceBehind: 0.03,                                            // behind pace when more than 3 % of the goal under the line
  paceAhead: 0.05,                                             // "ahead" is said only above 5 % of the goal
  dueWindowMin: 15,                                            // a planned drink is "due" for 15 minutes, then "missed"
  minDrinkMl: 50, minPlanMl: 100, planRoundMl: 50,             // smallest drink, smallest planned drink, rounding of a planned drink
  streakCap: 36600, keepDays: 120, windowDays: 120, olderDays: 365,       // a streak that reaches the loaded window reads olderDays more at a time (read.js loadOlder)
  noTimeAt: 720,                                               // a drink with no time and no plan to match is stored at 12:00 (live waterAddSip)
  hourFrom: 6, hourTo: 22,                                     // "when you drink" buckets
  heatFromC: 25, heatStepC: 5, heatStepMl: 250, heatMaxMl: 1000,   // weather goal: +250 ml for each full 5 C above 24 C (a day's high), at most +1000 ml; never lowers the goal. New rule: a dietitian confirms the numbers
  humidFromC: 28, humidPct: 70, humidMl: 250, workoutMin: 20, workoutMl: 250, sleepGapMin: 120, behindMinMl: 200,                      // and +250 ml more when it is 28 C or more and 70 % humid or more; a workout of 20 minutes or more adds +250 ml (AUT-042); all together at most +1000 ml
  weatherRoundMl: 50, adapterTimeoutMs: 8000, adapterRetries: 1, importDays: 14, healthMaxMl: 20000, tempMinC: -60, tempMaxC: 60,
  nudgeFrom: 1200, pantryLedgerDays: 90, pantryDays: 7,           // AUT-017: the evening nudge from 20:00; pantry sync for the last 7 days (live: 7)
  customMax: 4999, customStep: 50, goalMin: 1, goalMax: 20000, goalStep: 250, snoozeMax: 120, everyMax: 12,   // the live settings' own limits
};
