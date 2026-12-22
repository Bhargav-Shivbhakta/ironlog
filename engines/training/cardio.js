// Cardio: calorie and step estimates, split sessions, the saved entry, the steps breakdown.
// Port of gym/index.html: estimateCardioKcal, estimateCardioSteps, *ForSegments, segmentsForEntry, cardioKcalForEntry,
// the save-cardio entry builder and renderStepsBreakdown (numbers and text). `weight` is the program start weight (with the live fallback when none is set).
export function estimateCardioKcal(machine, duration, speed, incline, weight) {
  if (!duration) return null;
  weight = weight || 80;   // live fallback when the program has no start weight
  const m = (machine || '').toLowerCase();
  let mets;
  if (m.includes('run')) mets = 10;
  else if (m.includes('cycle')) mets = 7;
  else if (m.includes('elliptical')) mets = 5;
  else if (m.includes('stairmaster')) mets = 8;
  else if (m.includes('rowing')) mets = 7;
  else if (m.includes('jump rope')) mets = 11;
  else if (m.includes('swimming')) mets = 7;
  else if (m.includes('sports')) mets = 6;
  else if (m.includes('treadmill')) {
    const sp = speed || 0;
    if (sp < 4) mets = 3.5; else if (sp < 5.5) mets = 6; else if (sp < 7) mets = 9; else mets = 11;
    mets += ((incline || 0) / 2) * 0.5;
  } else mets = 5;
  const raw = mets * weight * (duration / 60);
  return { gross: Math.round(raw * 0.95), active: Math.round((mets - 1) * weight * (duration / 60) * 0.95) };
}
// Treadmill minutes correspond to real steps (2.5 ft stride), so they are not counted twice.
export function estimateCardioSteps(machine, duration, speed) {
  if (!duration || !(machine || '').toLowerCase().includes('treadmill')) return 0;
  return Math.round(((speed || 0) * 5280 * (duration / 60)) / 2.5);
}
export function kcalForSegments(segments, weight) {
  if (!segments || !segments.length) return null;
  let gross = 0, active = 0, any = false;
  for (const s of segments) { const k = estimateCardioKcal(s.machine, s.duration, s.speed, s.incline, weight); if (k) { gross += k.gross; active += k.active; any = true; } }
  return any ? { gross: Math.round(gross), active: Math.round(active) } : null;
}
export const stepsForSegments = (segments) => (!segments || !segments.length ? 0 : segments.reduce((s, g) => s + estimateCardioSteps(g.machine, g.duration, g.speed), 0));
// an old flat entry counts as one segment
export const segmentsForEntry = (e) => (Array.isArray(e.segments) && e.segments.length ? e.segments : [{ machine: e.machine, duration: e.duration, speed: e.speed, incline: e.incline }]);
// a watch's real numbers win over the estimate
export function kcalForEntry(e, weight) {
  if (e.activeCal || e.totalCal) {
    const active = e.activeCal || null, gross = e.totalCal || (e.activeCal ? Math.round(e.activeCal * 1.05) : null);
    if (active != null || gross != null) return { gross: gross != null ? gross : active, active: active != null ? active : gross };
  }
  return kcalForSegments(segmentsForEntry(e), weight);
}

// Build the saved entry from the form: splits (those with a duration) plus the optional watch fields. Same shape as the live save.
// f: {segments:[{machine,duration,speed,incline}], distance, elevation, activeCal, totalCal, avgHr, avgPace, effort, notes} (strings or numbers)
export function buildCardioEntry(f) {
  const segments = (f.segments || []).map((s) => ({ machine: s.machine, duration: parseFloat(s.duration) || null, speed: parseFloat(s.speed) || null, incline: parseFloat(s.incline) || null })).filter((s) => s.duration);
  if (!segments.length) return null;
  const numOrNull = (v) => { const n = parseFloat(v); return isNaN(n) ? null : n; };
  const entry = {
    machine: segments[0].machine,
    duration: segments.reduce((s, g) => s + (g.duration || 0), 0),
    speed: segments.length === 1 ? segments[0].speed : null,
    incline: segments.length === 1 ? segments[0].incline : null,
    segments: segments.length > 1 ? segments : undefined,
    distance: numOrNull(f.distance), elevation: numOrNull(f.elevation), activeCal: numOrNull(f.activeCal), totalCal: numOrNull(f.totalCal), avgHr: numOrNull(f.avgHr),
    avgPace: String(f.avgPace ?? '').trim() || null, effort: f.effort || null, notes: String(f.notes ?? '').trim(),
  };
  for (const k of Object.keys(entry)) if (entry[k] === undefined) delete entry[k];
  return entry;
}

// Steps breakdown under the check-in: steps already counted in cardio vs the rest of the day, and the active kcal of both.
export function stepsBreakdown(totalSteps, entries, weight) {
  weight = weight || 80;
  const cardioSteps = entries.reduce((s, e) => s + stepsForSegments(segmentsForEntry(e)), 0);
  const cardioActiveKcal = entries.reduce((s, e) => { if (e.activeCal) return s + e.activeCal; const k = kcalForSegments(segmentsForEntry(e), weight); return s + (k ? k.active : 0); }, 0);
  const total = parseInt(totalSteps, 10) || 0, remaining = Math.max(0, total - cardioSteps);
  const remainingKcal = Math.round(remaining * weight * 0.0005 * 0.95);
  let text = '';
  if (cardioSteps > 0 && total > 0) text = '≈' + cardioSteps + ' steps already counted in cardio above · ' + remaining + ' remaining steps ≈' + remainingKcal + ' active kcal';
  else if (cardioSteps > 0) text = '≈' + cardioSteps + ' steps estimated from cardio above (enter total daily steps in the field above to see the rest)';
  else if (total > 0) text = '≈' + remainingKcal + ' active kcal from steps';
  const showTotal = cardioActiveKcal > 0 || remainingKcal > 0;
  const grand = cardioActiveKcal + remainingKcal;
  return { cardioSteps, cardioActiveKcal, remaining, remainingKcal, text, showTotal, grand, totalText: showTotal ? grand + ' kcal  (cardio ' + cardioActiveKcal + ' + rest-of-day steps ' + remainingKcal + ')' : '' };
}
