// Focus on a task (T-09): a 25 minute countdown with pause and resume. Pure: the clock is passed in, so a reload or a second device shows the same time.
export const LENGTH = 25 * 60000;
export const start = (taskId, now, length = LENGTH) => ({ taskId, end: now + length, length, paused: false, left: length, startedAt: now });
export const left = (f, now) => (!f ? 0 : f.paused ? f.left : Math.max(0, f.end - now));
export const pause = (f, now) => (f.paused ? f : { ...f, paused: true, left: left(f, now) });
export const resume = (f, now) => (f.paused ? { ...f, paused: false, end: now + f.left } : f);
export const finished = (f, now) => !!f && !f.paused && f.end <= now;
export const elapsedMin = (f, now) => Math.max(1, Math.round((f.length - left(f, now)) / 60000));
export const clock = (ms) => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
