// The profile Training starts from when nothing about the person is stored yet (no made-up person, no sample plan): neutral numbers only.
// The shell (features/integration/lazy.js) should pass this to createModel instead of sampleProfile from sample.js, which is for the dev build and the tests.
import { addDays } from '../../engines/time/civil.js';
export const baseProfile = (today) => ({ name: '', habits: [], waterTarget: 2.5, weekSchedule: {}, program: { startDate: addDays(today, -120) }, targets: { steps: 9000 }, periodCardio: {} });
