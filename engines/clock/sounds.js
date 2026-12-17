// The sound slot. Every sound is either made by our own code (a recipe the player turns into audio, so we own it) or a licensed file listed here with
// its licence proof. A file sound plays only when `file` exists and `licence` names a contract; until then it shows as "not added yet" and is never offered.
// No streaming tracks. No sound makes a health claim (compliance): ambient sounds are called "Rain sound", never "sleep aid".
export const TONES = [
  { id: 'chime', label: 'Classic chime', kind: 'tone', own: true },
  { id: 'bells', label: 'Gentle bells', kind: 'tone', own: true },
  { id: 'beep', label: 'Digital beep', kind: 'tone', own: true },
  { id: 'rising', label: 'Rising tone', kind: 'tone', own: true },
  { id: 'dawn', label: 'Sunrise (slow rise)', kind: 'tone', own: true, ramp: true },
];
export const AMBIENT = [
  { id: 'rain', label: 'Rain sound', kind: 'ambient', own: true, recipe: { noise: 'white', lowpass: 3800, highpass: 400, gain: 0.35 } },
  { id: 'brown', label: 'Brown noise', kind: 'ambient', own: true, recipe: { noise: 'brown', lowpass: 1200, gain: 0.5 } },
  { id: 'pink', label: 'Pink noise', kind: 'ambient', own: true, recipe: { noise: 'pink', lowpass: 6000, gain: 0.4 } },
  { id: 'fan', label: 'Fan hum', kind: 'ambient', own: true, recipe: { noise: 'brown', lowpass: 500, gain: 0.55, hum: 120 } },
];
// slots for licensed or commissioned audio: add a row (file, licence = contract id, by) and it appears. Empty on purpose until a contract exists.
export const LICENSED = [];
export const SLOT_FIELDS = ['id', 'label', 'kind', 'file', 'licence', 'by'];
export const ALL = () => [...TONES, ...AMBIENT, ...LICENSED.filter(usable)];
export function usable(s) { return !!(s && s.file && s.licence && s.by && s.label && /^[a-z0-9-]+$/.test(s.id || '')); }
export const SOUND_IDS = [...TONES, ...AMBIENT, ...LICENSED].map((s) => s.id);
export const soundOf = (id) => ALL().find((s) => s.id === id) || TONES[0];
export const ringTones = () => ALL().filter((s) => s.kind === 'tone' || s.kind === 'file');
export const ambientList = () => ALL().filter((s) => s.kind === 'ambient');
// what the Sounds sheet says about the slot
export const slotStatus = () => ({ own: TONES.length + AMBIENT.length, licensed: LICENSED.filter(usable).length, waiting: LICENSED.filter((s) => !usable(s)).map((s) => s.id), note: LICENSED.length ? '' : 'More sounds arrive when licensed audio is added. Until then every sound is made by the app itself.' });
