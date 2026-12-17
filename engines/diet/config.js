// Every rule number of the Diet engine lives in this one file, each with its source.
// Sources: C = docs/legal/health-compliance.md (section), D = docs/product/diet-next.md (section), R = CEO decisions
// (docs/product/ceo-requests-2026-12-17.md, "Pace, eligibility, age"), M = approved mockup design/diet-setup.html, L = the live app.
// All numbers are DRAFT until the dietitian signs them (C section 8). Nothing outside this file may hard-code one.
// There is no text here that claims to treat or cure anything; wording lives in copy.js.

export const RULES = Object.freeze({
  // ---- who the targets are for ----
  minAge: 18,                         // R "Minimum age for Home Hub: 18"; C section 6
  // ---- resting energy: Mifflin-St Jeor, 10 x kg + 6.25 x cm - 5 x age + sexTerm ----
  bmr: { perKg: 10, perCm: 6.25, perYear: 5 },       // D 2.1 step 1
  sexTerm: { male: 5, female: -161, other: -78 },      // D 2.1: "prefer not to say" = midpoint of both (-78)
  // ---- daily burn = resting energy x factor ----
  activityFactor: { sitting: 1.2, feet: 1.375, active: 1.55, veryActive: 1.725 },   // D 2.1 step 2, M step 3 (1.9 is not offered)
  defaultActivity: 'feet',
  // ---- energy of body weight ----
  kcalPerKg: 7700,                    // D 2.1 step 3 (1 kg per week = 1,100 kcal a day)
  // ---- hard floors on the EATING target (never lowered for exercise) ----
  floor: { female: 1200, male: 1500, other: 1350 },    // C 2.3 "Calorie floor"
  floorNeverBelowBmr: true,           // C 2.3: also never below resting energy
  // ---- pace (kg a week) ----
  pace: {
    recommendedPctPerWeek: 0.75,      // R "recommended up to 0.75% of body weight a week"
    fasterPctPerWeek: 1.0,            // R "a faster zone up to 1% a week"
    fasterAbsoluteKgPerWeek: 1.0,     // C 2.6.2 "the lower of 1.0% of body weight and 1.0 kg a week" (CEO has not changed this part: open point O-1)
    fasterMinBmi: 25,                 // R "offered only at BMI 25 or more"; C 2.6.2 Eligibility
    minKgPerWeek: 0.1,                // design choice [ESTIMATE]: the slider never goes to zero (that is "keep")
    gainMaxKgPerWeek: 0.5,            // C 2.3 "Gain pace" [ESTIMATE]
    fasterBackWithinKg: 3,            // C 2.6.2 closeness to goal: drops back within 3 kg of goal
    // (C 2.6.2 also drops the faster pace within BMI 1.0 of the 18.5 line; the BMI >= 25 rule above already covers it)
    fasterExpiryWeeks: 4,             // C 2.6.2 duration: expires after 4 weeks, must re-confirm
    fasterMaxWeeksInRow: 12,          // C 2.6.2: never more than 12 weeks in a row
    fasterRestWeeks: 2,               // C 2.6.2: then 2 weeks at the recommended pace
    tooFastWeeksInRow: 2,             // C 2.6.2 measured loss and C 2.3 adaptive: two weeks in a row
  },
  // ---- body mass index lines ----
  bmi: { underweight: 18.5, severeUnderweight: 17 },   // C 2.3, C 2.6.2 (goal never below 18.5; under 17 also shows support lines)
  // ---- protein rules, grams per kg a day ----
  protein: {
    baseline: { min: 0.8, max: 0.8, dflt: 0.8 },       // C 3 Baseline (RDA)
    active: { min: 1.2, max: 1.6, dflt: 1.4 },         // C 3 Active; default 1.4 from M
    muscle: { min: 1.6, max: 2.2, dflt: 1.9 },         // C 3 Muscle gain; default 1.9 from M
    custom: { min: 0.8, max: 2.2, dflt: 2.0 },         // C 3 Custom: hard cap 2.2, none below 0.8
    ackAbove: 1.6,                    // M: the "higher protein" confirm (W8) shows above 1.6 g per kg
    defaultRule: 'active',
  },
  fatShare: 0.25,                     // D 2.1 step 5 "fat about 25 % of kcal"
  kcalPerG: { protein: 4, carbs: 4, fat: 9 },
  // ---- goal date is a range, never one date ----
  dateRange: { fastFactor: 0.8, slowFactor: 1.35 },    // M script: weeks x 0.8 to weeks x 1.35
  // ---- weekly adaptive check ----
  adaptive: {
    windowDays: 14,                   // D 2.2 step 1
    minWeighIns: 3,                   // D 2.2 "at least 3 weigh-ins"
    minLoggedDays: 5,                 // D 2.2 "and 5 logged days in the week"
    maxStepKcal: 150,                 // D 2.2 step 4 "at most about 100 to 150 kcal a week"
    lowLogShare: 0.8,                 // C 2.3 "Very low logging: under 80% of the floor"
    lowLogDays: 4,                    // ... on 4 or more days in 7
    confidence: { highLogged: 7, highWeighIns: 6, lowLogged: 5, lowWeighIns: 4 },   // design choice [ESTIMATE]: how sure the card says it is
    w7EveryDays: 7,                   // C 2.3: W7 at most once a week
    minChangeKcal: 25,                // below this the proposal says "keep" (no card for noise) [ESTIMATE, design choice]
  },
  // ---- the day card (live dayStat, assets/diet-core.js) ----
  day: { under: 0.88, over: 1.06, proteinOk: 0.9 },    // L
  // ---- training-day targets (AUT-040): protein goes up, calories only when the goal is not to lose (C 2.6.5: workouts never raise a losing person's eating target) ----
  trainingDay: { protein: 20, kcalGainKeep: 300 },   // A AUT-040 text, limited by C 2.6.5
  // ---- meal plan from the pantry (design choices, not health rules) ----
  plan: { days: 7, pantryWeight: 3, likeBonus: 1, avoidPenalty: 4, repeatPenalty: 1.5, useByBonus: 2, useByDays: 3, overBudgetPenalty: 1, minSliderGap: 1 },   // M design choice [ESTIMATE]
  // ---- Energy card ----
  energy: {
    stepKcalPerKgStep: 0.0005 * 0.95,                  // L (gym stepsBreakdown): kcal = steps x kg x 0.0005 x 0.95
    liftMet: 4,                                        // L estimateLiftKcal: 4 x kg x hours (MET 5 minus resting 1)
    defaultWeightKg: 80,              // L stepsBreakdown fallback when no weight is known
  },
});

export const SEX = ['female', 'male', 'other'];
