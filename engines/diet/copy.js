// The few sentences the engine itself returns. DRAFT wording from the approved mockup (design/diet-setup.html) and the compliance
// doc (W4, W16, W17). Legal and clinician review pending (compliance doc section 8). No claim to treat, cure or diagnose anything.
const fmt = (t, v) => String(t).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : ''));
export const COPY = Object.freeze({
  floor: 'We keep your target at {floor} calories a day or more.',                             // W4
  fasterLine: 'Faster pace on. Eat at least {floor} calories.',                               // W17b one-line version
  fasterBanner: 'Faster pace: {pace} kg a week. Faster than recommended. Not medical advice.', // W17a
  fasterCard: 'Faster pace today ({pace} kg a week). Eat at least {floor} calories.',        // W17b first line
  notEnough: 'Two more weeks of logging and I can tune this.',                                 // D 2.2
  goalLow: '{kg} kg is the lowest goal we can plan.',                                          // mockup
  estimate: 'All numbers are estimates.',                                                      // decision: Energy card
});
export const say = (key, vars) => fmt(COPY[key], vars);
