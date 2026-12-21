// The few pure helpers the Skin widget views share with the peek (dates in words, the reaction list): no engine, nothing to load.
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const parts = (key) => { const [y, m, d] = key.split('-').map(Number); return { y, m, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };
export const longDate = (key) => { const p = parts(key); return WD[p.wd] + ' ' + p.d + ' ' + MON[p.m - 1]; };
export const dayWord = (key) => WD[parts(key).wd];
export const REACT = ['No reaction', 'Mild dryness', 'Redness', 'Peeling', 'Burning', 'More bumps', 'Irritation', 'Other'];
export const BACK_DAYS = 6;
