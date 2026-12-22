// A virtual clock for landing captures and comparisons (add as an init script): performance.now, Date.now, rAF, timers and every CSS
// animation stand still until window.__advance(ms) moves them. Two pages stepped the same way show the same frame.
(() => {
  const rST = window.setTimeout.bind(window);
  let vt = 0, id = 1, timers = [], rafs = []; const base = Date.parse('2026-12-22T18:10:00Z');
  const anims = new Map();
  performance.now = () => vt; Date.now = () => base + vt;
  window.requestAnimationFrame = (cb) => { const i = id++; rafs.push({ i, cb }); return i; };
  window.cancelAnimationFrame = (i) => { rafs = rafs.filter((r) => r.i !== i); };
  window.setTimeout = (fn, ms = 0, ...a) => { const i = id++; timers.push({ i, t: vt + Math.max(0, +ms || 0), fn, a }); return i; };
  window.setInterval = (fn, ms = 0, ...a) => { const i = id++; timers.push({ i, t: vt + Math.max(1, +ms || 1), fn, a, rep: Math.max(1, +ms || 1) }); return i; };
  window.clearTimeout = window.clearInterval = (i) => { timers = timers.filter((x) => x.i !== i); };
  const flush = () => new Promise((r) => rST(r, 0));
  function sync() {
    for (const a of document.getAnimations()) {
      if (!anims.has(a)) { anims.set(a, vt); try { a.pause(); } catch (e) {} }
      const st = anims.get(a); try { a.currentTime = (vt - st) * (a.playbackRate || 1); } catch (e) {}
    }
  }
  // move the clock by dt ms in 16 ms frames, running due timers and rAF callbacks on the way
  window.__advance = async (dt, step = 16) => {
    const end = vt + dt;
    while (vt < end) {
      const target = Math.min(end, vt + step);
      for (;;) { timers.sort((x, y) => x.t - y.t || x.i - y.i); const n = timers[0]; if (!n || n.t > target) break;
        vt = n.t; if (n.rep) n.t += n.rep; else timers.shift(); try { typeof n.fn === 'function' ? n.fn(...n.a) : 0; } catch (e) { console.error(e); } await flush(); }
      vt = target; const rs = rafs; rafs = []; for (const r of rs) { try { r.cb(vt); } catch (e) { console.error(e); } } await flush(); sync();
    }
  };
  window.__vt = () => vt;
})();
