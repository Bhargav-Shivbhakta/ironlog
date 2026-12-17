// The card record (analytics-ten.md §7 card.js, reshaped for U-10: headline = advice, one line, the rest behind "Why?").
import { HINT_BADGE } from './wording.js';

export const needs = (def, message) => ({ id: def.id, app: def.app, apps: def.apps || [def.app], topic: def.topic, needs: message });

// chart series and table come from the same points, so they can never disagree (test 7: table parity)
export const tableOf = (points, cols) => ({ cols, rows: points.map((p) => [p.label != null ? p.label : String(p.x), p.value != null ? p.value : p.y]) });

export function makeCard(def, facts, outcome, today) {
  const f = facts, why = def.why(f), early = def.early ? !!def.early(f) : false;
  return {
    id: def.id, app: def.app, apps: def.apps || [def.app], topic: def.topic, question: def.question, cross: !!def.cross,
    headline: typeof outcome.headline === 'function' ? outcome.headline(f) : outcome.headline,
    support: typeof outcome.support === 'function' ? outcome.support(f) : outcome.support,
    badge: early && def.hintBadge !== false && def.cross ? HINT_BADGE : null,
    confidence: early ? 'early' : 'ok',
    basis: { text: def.basis(f), n: f.n != null ? f.n : null },
    visual: outcome.visual ? outcome.visual(f) : null,
    why, dataNote: def.noteOnly ? why.note : [def.basis(f), why.note].filter(Boolean).join(' '),
    action: Object.assign({ params: {} }, typeof outcome.action === 'function' ? outcome.action(f) : outcome.action),
    visibility: def.privacy.partner === 'never' ? 'only-you' : 'shareable',
    strength: f.strength || 0, outcome: outcome.id, updated: today,
  };
}
