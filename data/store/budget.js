// Per-screen read and listener budgets (architecture 07 §7.3). A screen declares its budget in development
// and in the test harness; end() reports what it used and whether it went over.
export function createBudget({ backend, listeners, report = () => {} }) {
  const open = new Set();
  return {
    noteListeners() { const n = listeners(); for (const h of open) h.peak = Math.max(h.peak, n); },
    begin(label, limits = { reads: 20, listeners: 6 }) {
      const h = { peak: listeners(), r0: backend.stats().reads };
      open.add(h);
      return {
        end() {
          open.delete(h);
          const r = { label, reads: backend.stats().reads - h.r0, listeners: Math.max(h.peak, listeners()), limits };
          r.over = r.reads > limits.reads || r.listeners > limits.listeners;
          if (r.over) report({ kind: 'budget', ...r });
          return r;
        },
      };
    },
  };
}
