// The faster-pace life cycle and its daily warning state (C 2.6; CEO: the warning shows inside the app only, lock screen stays generic).
// A pure state machine: every function takes the stored pace record and returns a new one. Stored: the pace, the dates, "check-in done",
// and an audit line (date, app version, text version). The weekly check-in ANSWERS are never stored (C 2.6.5 #10).
//   state = {pace, confirmedOn, startedOn, expiresOn, restUntil, returnedOn, lastCardOn, lastCheckOn, audit}
// The 12-week run counts from `startedOn` and survives short breaks: a new run starts only after 14 days at the recommended pace.
import { RULES } from './config.js';
import { say } from './copy.js';
import { addDays } from '../time/civil.js';

const P = RULES.pace, EMPTY = Object.freeze({ pace: null, confirmedOn: null, startedOn: null, expiresOn: null, restUntil: null, returnedOn: null, lastCardOn: null, lastCheckOn: null, audit: null });
export const emptyPace = () => ({ ...EMPTY });

// Confirm a faster pace (the person tapped "I understand" on the blocking sheet). Refused during the 2-week rest or when not eligible.
export function confirmFaster(state, { pace, today, limits, appVersion = '', textVersion = '' }) {
  const s = state || emptyPace();
  if (!limits || !limits.fasterOffered) return { ok: false, reason: limits ? limits.fasterReason : 'noLimits', state: s };
  if (s.restUntil && today < s.restUntil) return { ok: false, reason: 'rest', state: s };
  if (!(pace > limits.recommendedMax && pace <= limits.fasterMax)) return { ok: false, reason: 'outOfZone', state: s };
  return { ok: true, state: { ...s, pace, confirmedOn: today, startedOn: s.startedOn && s.returnedOn && today >= addDays(s.returnedOn, P.fasterRestWeeks * 7) ? today : s.startedOn || today, expiresOn: addDays(today, P.fasterExpiryWeeks * 7), lastCheckOn: today, lastCardOn: null, audit: { confirmedOn: today, appVersion, textVersion } } };
}
// One tap back to the recommended pace, from anywhere, no questions. After the 12-week limit a 2-week rest follows.
export function returnToRecommended(state, { today, reason = 'chosen' }) {
  const s = state || emptyPace();
  return { ...s, pace: null, confirmedOn: null, expiresOn: null, returnedOn: today, lastCardOn: null, restUntil: reason === 'maxWeeks' ? addDays(today, P.fasterRestWeeks * 7) : s.restUntil, returnedFor: reason };
}
// The weekly check-in: "Yes" returns to the recommended pace; "No" records that it was done. The answer itself is not kept.
export function answerWeekly(state, { yes, today }) {
  return yes ? returnToRecommended(state, { today, reason: 'checkinYes' }) : { ...state, lastCheckOn: today };
}
export const cardShown = (state, today) => ({ ...state, lastCardOn: today });

// What the app shows today. ctx: {today, limits (paceLimits for the current weight and goal), overCap (weeklyCheck flag)}.
// Applies the automatic returns first; `state` in the result is the state after them (the caller saves it if `changed`).
export function fasterToday(state, { today, limits, overCap = false, floor = null }) {
  let s = state || emptyPace(), forced = null;
  if (s.pace != null) {
    if (!limits || !limits.fasterOffered) forced = 'notEligible';                                   // BMI under 25, near goal, flags
    else if (s.pace > limits.fasterMax) forced = 'aboveCap';                                        // weight dropped, so the cap dropped
    else if (overCap) forced = 'overCap';                                                           // measured loss above the cap two weeks in a row
    else if (s.startedOn && today >= addDays(s.startedOn, P.fasterMaxWeeksInRow * 7)) forced = 'maxWeeks';
    else if (s.expiresOn && today >= s.expiresOn) forced = 'expired';                               // W17d: must confirm again
    if (forced) s = returnToRecommended(s, { today, reason: forced });
  }
  const on = s.pace != null, vars = { pace: on ? s.pace.toFixed(1) : '', floor: floor != null ? Number(floor).toLocaleString('en-US') : '' };
  const due = on && s.lastCheckOn && today >= addDays(s.lastCheckOn, 7);
  return {
    state: s, changed: forced != null, active: on, forcedReturn: forced, pace: s.pace, expiresOn: s.expiresOn,
    expiryNotice: forced === 'expired',                                                              // show W17d
    weeklyCheckDue: !!due,                                                                           // show W17c before the new weekly target
    dailyCardDue: on && s.lastCardOn !== today,                                                      // W17b card, first open of the day
    line: on ? say('fasterLine', vars) : null, banner: on ? say('fasterBanner', vars) : null, card: on ? say('fasterCard', vars) : null,
    showSupport: on || forced === 'overCap' || forced === 'checkinYes',                              // W6 one tap away
    canConfirmAgain: !(s.restUntil && today < s.restUntil),
    surfaces: { inApp: true, lockScreen: false, push: false },                                       // the long warning never goes to the lock screen
    celebrate: false,                                                                                // no streaks, badges or praise for restriction (C 2.6.5 #6)
  };
}
