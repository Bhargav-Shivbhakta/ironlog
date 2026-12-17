// Every number the Insights engine decides with, in one place (analytics-ten.md §3, §4, §9; RULES U-10).
// A test fails if a rule file holds a threshold that is not read from here.
export const RULES = {
  strength: { minSessions: 4, minWeeks: 3, windowWeeks: 8, upKg: 1, downKg: -2.5 },            // T1: 4 sessions over 3 weeks
  today: { minNights: 14, shortSleepH: 6, sleepBelowUsualH: 1, legsHeavy: 1.15 },                // T3
  balance: { minWeeks: 2, behind: 0.6, targetLowKg: 2000, targetHighKg: 4000, justUnderKg: 1500 }, // T2: 40% of usual is "behind"
  plan: { minWeeks: 2 },                                                                        // T4
  energy: { minMeals: 1 },                                                                      // D1
  weight: { minWeighIns: 10, minDays: 21, windowDays: 28, workingKgWeek: 0.1, earlyDays: 42 }, // D2, D3
  goalDate: { maxWeeks: 52 },
  cross: {
    sleep: { cutH: 6, minNights: 21, minPerSide: 8, hintPerSide: 3, minGapPct: 10 },           // X1
    protein: { cutG: 100, minWeeks: 8, hintWeeks: 6, minPerSide: 3 },                           // X3
    food: { hint: 5, ok: 6, perSide: 3 }, skin: { hint: 21, ok: 28, perSide: 5, flareDays: 5 }, water: { hint: 12, ok: 21, perSide: 5, cutMl: 2000 }, // X2, X4, X5
    snacks: { hint: 4, ok: 5, perSide: 2 }, chores: { hint: 6, ok: 10, perSide: 3 }, pledge: { hint: 6, ok: 8, perSide: 3 },                          // X7, X8, X10
    weekend: { minItems: 8, minWeeks: 6, minShare: 0.5 }, focus: { minItems: 15, minWeeks: 3 },                                                       // X6, X9
  },
  custom: { minPeriods: 6, minPerSide: 3, okPeriods: 8, minRangeShare: 0.1, defaultWeeks: 8, weeks: [4, 8, 12] }, // §9
  protein: { minDays: 4, windowDays: 7, shortShare: 0.9 }, water: { minDays: 3, windowDays: 7, goodShare: 0.7 },       // D4, D5
  budget: { minDay: 7, nearShare: 0.05, minMonths: 3, minSavingMonths: 2, usualBand: 0.05 },                          // B1 to B4
  chores: { minWeeks: 2, fairLow: 0.4, fairHigh: 0.6, slipWeeks: 3, doneAll: 1 },                                      // C1 to C3
  pledge: { minDays: 7, goodShare: 0.7, minWeeks: 4, failShare: 0.5, minPerDay: 4, trendWeeks: 8, trendGap: 0.1, raiseAbove: 0.85 }, // P1 to P3
  skin: { minWeeks: 3, minAfterWeeks: 4, minNights: 7, changeShare: 0.1, goodShare: 0.7 },                              // S1 to S3
  slots: { z: 2.5, minShare: 0.4 },                                                                                      // time-of-day and weekday patterns
  other: { todoWeeks: 4, todoItems: 15, scheduleFull: 0.9, clockWeeks: 2, groceryWeeks: 4, groceryShare: 0.3, busyEvents: 3, pinnedMany: 6 },
  recap: { minDays: 3 }, rank: { repeatDays: 7 },
  split: { alpha: 'two-sided 2%' },
  words: { headlineMaxWords: 10, headlineMaxChars: 60, supportMaxWords: 14, supportMaxChars: 80, actionMaxWords: 6, actionMaxChars: 32 },
  rounding: { kg: 0.1, liftKg: 0.5 },
};
// Two-sided 2% critical values of Student's t by degrees of freedom (the next lower row is used: never too lenient).
export const T_CRIT = [[1, 31.821], [2, 6.965], [3, 4.541], [4, 3.747], [5, 3.365], [6, 3.143], [7, 2.998], [8, 2.896], [9, 2.821], [10, 2.764],
  [12, 2.681], [14, 2.624], [16, 2.583], [18, 2.552], [20, 2.528], [25, 2.485], [30, 2.457], [60, 2.39], [120, 2.358]];
