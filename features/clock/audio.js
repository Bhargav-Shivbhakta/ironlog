// Sound for rings, previews and ambient focus sound. Every tone is made here with Web Audio (so we own it); a licensed file plays only when the slot says it may.
// Nothing makes noise before a tap or a ring: browsers keep the audio paused until the person has touched the page, and a ring that cannot sound falls back to the visible sheet and a vibration.
import { soundOf } from '../../engines/clock/sounds.js';

const NOTES = { chime: [[880, 0, 0.5], [1320, 0.35, 0.7]], bells: [[523, 0, 1.2], [659, 0.3, 1.2], [784, 0.6, 1.4]], beep: [[1000, 0, 0.12], [1000, 0.2, 0.12], [1000, 0.4, 0.12]], rising: [[440, 0, 0.25], [554, 0.25, 0.25], [659, 0.5, 0.25], [880, 0.75, 0.5]], dawn: [[392, 0, 1.6], [494, 0.8, 1.6], [587, 1.6, 1.8]] };
export function createAudio({ AudioCtx = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null, vibrate = typeof navigator !== 'undefined' && navigator.vibrate ? (p) => navigator.vibrate(p) : () => {}, fetchFile = null } = {}) {
  let ctx = null, loop = null, ambient = null, vol = 1, own = null, playing = null;       // own: the person's file as a data URL
  const ac = () => { if (!AudioCtx) return null; if (!ctx) { try { ctx = new AudioCtx(); } catch { return null; } } if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; };
  const tone = (c, f, at, len, g, dest) => { const o = c.createOscillator(), e = c.createGain(); o.type = 'sine'; o.frequency.value = f; e.gain.setValueAtTime(0.0001, c.currentTime + at); e.gain.exponentialRampToValueAtTime(g, c.currentTime + at + 0.02); e.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + at + len); o.connect(e); e.connect(dest); o.start(c.currentTime + at); o.stop(c.currentTime + at + len + 0.05); };
  function playOwn(c) {
    fetch(own).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((buf) => { const src = c.createBufferSource(), g = c.createGain(); g.gain.value = vol; src.buffer = buf; src.connect(g); g.connect(c.destination); if (playing) try { playing.stop(); } catch { /* done */ } playing = src; src.start(0, 0, Math.min(30, buf.duration)); }).catch(() => once('chime'));
  }
  function once(id, { ramp = false } = {}) {
    if (id === 'own') { const c = ac(); if (!c) return false; if (own) { playOwn(c); return true; } id = 'chime'; }
    const s = soundOf(id), c = ac(); if (!c) return false;
    if (s.kind === 'file' && s.file && fetchFile) { fetchFile(s.file).then((buf) => c.decodeAudioData(buf)).then((b) => { const src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.start(); }).catch(() => once('chime')); return true; }
    const out = c.createGain(); out.gain.value = vol; out.connect(c.destination);
    if (ramp || s.ramp) { out.gain.setValueAtTime(0.05 * vol, c.currentTime); out.gain.linearRampToValueAtTime(vol, c.currentTime + 20); }
    for (const [f, at, len] of NOTES[s.id] || NOTES.chime) tone(c, f, at, len, 0.35, out);
    return true;
  }
  function noise(c, r) {                                         // a looped noise buffer shaped by the recipe (rain, brown, pink, fan)
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (r.noise === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else if (r.noise === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; } else d[i] = w * 0.6; }
    const src = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(); src.buffer = buf; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = r.lowpass || 4000; g.gain.value = (r.gain || 0.3) * vol; src.connect(lp); let tail = lp;
    if (r.highpass) { const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = r.highpass; lp.connect(hp); tail = hp; }
    tail.connect(g); g.connect(c.destination); src.start(); return { stop() { try { src.stop(); } catch { /* already stopped */ } } };
  }
  return {
    available: () => !!AudioCtx, unlock: () => { ac(); }, setVolume: (v) => { vol = Math.max(0, Math.min(1, v)); },
    setOwn: (url) => { own = url || null; },
    preview: (id) => once(id),
    ring(id, opts) { this.stop(); const ok = once(id, opts), every = id === 'own' && own ? 30000 : 4000; vibrate([300, 150, 300]); loop = setInterval(() => { once(id, opts); vibrate([300, 150, 300]); }, every); return ok; },
    stop() { if (loop) { clearInterval(loop); loop = null; } if (playing) { try { playing.stop(); } catch { /* done */ } playing = null; } vibrate(0); },
    ambient(id) { const s = soundOf(id), c = ac(); this.stopAmbient(); if (!c || !s.recipe) return false; ambient = noise(c, s.recipe); return true; },
    stopAmbient() { if (ambient) { ambient.stop(); ambient = null; } },
    ringing: () => !!loop,
  };
}
