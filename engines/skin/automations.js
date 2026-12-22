// The Skin automations (docs/architecture/17-automations-2.md). Each is a rule for the shell's Automations engine (engines/automations): a mode the person picks
// (Do it / Ask me / Off) and ONE Undo. The engine owns modes, the ledger, the chain limit and the daily cap; these are only the rules.
//  AUT-003 routine steps -> a block in Schedule (Do)      AUT-015 routine reminders (Do)         AUT-035 Grocery bought -> refill, my own products only (Do)
//  AUT-037 product low -> Grocery (Ask)                   AUT-038 product low -> reminder (Do)   AUT-041 follow my day: reminder times follow wake and sleep (Do)
//  AUT-043 workout day -> hard-session routine (Show: lists in Today)   SKN-UV today's UV and dry air -> proposals (Ask)
//  SKN-EXP expiry 30 days ahead -> reminder (Do)          SKN-PHOTO monthly photo nudge -> reminder (Do)
// Cross-app details come through adapters (ctx.a(app)), ids only on the bus:
//   schedule  {addBlock({label, date, start, minutes, steps, ref}) -> token, removeBlock(token)}    reminders {schedule({at, text, ref}) -> token, cancel(token)}
//   grocery   {line(lineId) -> {name, qty, date, key}|null, add({name, qty, from}) -> token, remove(token)}    training {day(date) -> {sessions:[{durationSec}], planStatus}}
// skin = createSkin(); settings are read from skin.settings() (each rule also respects the person's own toggle there).
import { followDay } from './adapt.js';
import { endDate, remindOn } from './expiry.js';

export const RULE_IDS = ['AUT-003', 'AUT-015', 'AUT-035', 'AUT-037', 'AUT-038', 'AUT-041', 'AUT-043', 'SKN-UV', 'SKN-EXP', 'SKN-PHOTO'];
const time = (d, hm) => d + 'T' + hm + ':00';
const maybe = async (ctx, app) => { try { return await ctx.a(app); } catch { return null; } };

export function createSkinAutomations(skin, { services = null } = {}) {
  const day = (ctx) => skin.day(ctx.date);
  return [
    { id: 'AUT-003', app: 'skin', kind: 'do', title: 'Routine steps in your Schedule', default: 'do', needs: ['skin', 'schedule'], when: { time: true },
      plan: async (_i, ctx) => { const d = await day(ctx), secs = d.sections.filter((s) => s.steps.some((x) => x.due)); if (!secs.length) return null;
        return { ref: 'blocks-' + ctx.date, text: secs.length + (secs.length === 1 ? ' skin block' : ' skin blocks') + ' added to Schedule', data: { date: ctx.date, blocks: secs.map((s) => ({ label: s.name, start: s.time || '', minutes: s.minutes, steps: s.steps.filter((x) => x.due).map((x) => x.name), ref: 'skin-' + s.key + '-' + ctx.date })) } }; },
      apply: async (data, ctx) => { const sc = await maybe(ctx, 'schedule'); if (!sc) throw new Error('Schedule is not available'); const tokens = []; for (const b of data.blocks) tokens.push(await sc.addBlock({ ...b, date: data.date })); return tokens; },
      undo: async (tokens, ctx) => { const sc = await maybe(ctx, 'schedule'); for (const t of tokens || []) if (sc) await sc.removeBlock(t); } },

    { id: 'AUT-015', app: 'skin', kind: 'do', title: 'Routine reminders', default: 'do', needs: ['skin'], when: { time: true },
      plan: async (_i, ctx) => { const d = await day(ctx), st = await skin.settings(), out = d.sections.filter((s) => s.steps.some((x) => x.due && !x.done) && (s.time || st.reminders[s.slot])); if (!out.length) return null;
        return { ref: 'rem-' + ctx.date, text: out.length + (out.length === 1 ? ' reminder' : ' reminders') + ' set for today', data: { items: out.map((s) => ({ at: time(ctx.date, s.time || st.reminders[s.slot]), text: s.name + ' · ' + s.steps.filter((x) => x.due).length + ' steps', ref: 'skin-' + s.key + '-' + ctx.date })) } }; },
      apply: async (data, ctx) => { const r = await maybe(ctx, 'reminders'); if (!r) throw new Error('Reminders are not available'); const t = []; for (const i of data.items) t.push(await r.schedule(i)); return t; },
      undo: async (t, ctx) => { const r = await maybe(ctx, 'reminders'); for (const x of t || []) if (r) await r.cancel(x); } },

    { id: 'AUT-035', app: 'skin', kind: 'do', title: 'A bought product refills the bottle', default: 'do', needs: ['skin', 'grocery'], when: ['shop.lineBought'],
      input: (env) => (env.data && env.data.lineId ? { lineId: env.data.lineId } : null),
      plan: async (i, ctx) => { const g = await maybe(ctx, 'grocery'), line = g && (await g.line(i.lineId)); if (!line) return null; const mine = (await skin.products()).find((p) => !p.household && p.sentToGrocery && p.name.toLowerCase().replace(/[^a-z0-9]+/g, '') === String(line.name).toLowerCase().replace(/[^a-z0-9]+/g, '')); if (!mine) return null;
        return { ref: 'refill-' + mine.id + '-' + i.lineId, text: mine.name + ' refilled', data: { line, id: mine.id, before: { remaining: mine.remaining, refills: mine.refills || 0 } } }; },
      apply: async (data) => { const done = await skin.boughtLine(data.line); return { done, before: data.before, id: data.id }; },
      undo: async (t) => { await skin.updateProduct(t.id, { remaining: t.before.remaining, refills: t.before.refills }); } },

    { id: 'AUT-037', app: 'skin', kind: 'ask', title: 'Running low: add to Grocery', default: 'ask', needs: ['skin', 'grocery'], when: ['skin.productLow'],
      input: (env) => (env.data && env.data.skinProductId ? { id: env.data.skinProductId } : null),
      plan: async (i) => { const p = (await skin.products()).find((x) => x.id === i.id); if (!p || p.household || p.sentToGrocery) return null; return { ref: 'low-' + p.id, text: p.name + ' is running low · add to Grocery', data: { id: p.id } }; },
      apply: async (data) => skin.sendLowToGrocery([data.id]),
      undo: async (r) => { if (r && r.undo) await r.undo(); } },

    { id: 'AUT-038', app: 'skin', kind: 'do', title: 'Running low: remind me', default: 'do', needs: ['skin'], when: ['skin.productLow'],
      input: (env) => (env.data && env.data.skinProductId ? { id: env.data.skinProductId } : null),
      plan: async (i, ctx) => { const p = (await skin.products()).find((x) => x.id === i.id); if (!p) return null; return { ref: 'lowrem-' + p.id, text: 'Reminder: ' + p.name + ' is almost used up', data: { at: time(ctx.date, '18:00'), text: p.name + ' is almost used up', ref: 'skin-low-' + p.id } }; },
      apply: async (data, ctx) => { const r = await maybe(ctx, 'reminders'); if (!r) throw new Error('Reminders are not available'); return r.schedule(data); },
      undo: async (t, ctx) => { const r = await maybe(ctx, 'reminders'); if (r) await r.cancel(t); } },

    { id: 'AUT-041', app: 'skin', kind: 'do', title: 'Reminders follow your day', default: 'do', needs: ['skin'], when: ['day.shapeChanged'],
      input: (env) => (env.data && env.data.wake && env.data.sleep ? { wake: env.data.wake, sleep: env.data.sleep } : null),
      plan: async (i) => { const st = await skin.settings(); if (st.followDay === false) return null; const t = followDay(i); if (t.am === st.reminders.am && t.pm === st.reminders.pm) return null; return { ref: 'follow-' + i.wake + i.sleep, text: 'Skin reminders at ' + t.am + ' and ' + t.pm, data: { times: t, before: { ...st.reminders } } }; },
      apply: async (data) => { await skin.setSettings({ reminders: data.times }); return data.before; },
      undo: async (before) => { await skin.setSettings({ reminders: before }); } },

    { id: 'AUT-043', app: 'skin', kind: 'show', title: 'Workout day: a gentler night routine is offered', default: 'on', needs: ['skin', 'training'], when: ['workout.finished'] },

    { id: 'SKN-UV', app: 'skin', kind: 'ask', title: 'Today\'s UV and dry air change your routine', default: 'ask', needs: ['skin'], when: { time: true },
      plan: async (_i, ctx) => { const st = await skin.settings(); let weather = null, training = null;
        if (services && st.place) { const w = await services.weather(st.place, ctx.date); weather = w.ok ? w.weather : null; }
        const tr = await maybe(ctx, 'training'); if (tr) { const { trainingState } = skin.A, d = await tr.day(ctx.date); training = trainingState({ sessions: d.sessions || [], planStatus: d.planStatus || null }); }
        const ps = await skin.proposals(ctx.date, { weather, training }); if (!ps.length) return null; return { ref: 'adapt-' + ctx.date, text: ps.length + (ps.length === 1 ? ' change' : ' changes') + ' for today\'s routine', data: { date: ctx.date, ps } }; },
      apply: async (data) => { for (const p of data.ps) await skin.accept(data.date, p); return data; },
      undo: async (data) => { for (let i = 0; i < data.ps.length; i++) await skin.undo(); } },

    { id: 'SKN-EXP', app: 'skin', kind: 'do', title: 'Expiry reminder, 30 days ahead', default: 'do', needs: ['skin'], when: { time: true },
      plan: async (_i, ctx) => { const due = (await skin.expiryDue()).filter((p) => remindOn(p) <= ctx.date); if (!due.length) return null;
        return { ref: 'exp-' + ctx.date, text: due.length + (due.length === 1 ? ' product ends' : ' products end') + ' soon', data: { items: due.map((p) => ({ at: time(ctx.date, '09:00'), text: p.name + ' ends ' + endDate(p), ref: 'skin-exp-' + p.id })), ids: due.map((p) => p.id) } }; },
      apply: async (data, ctx) => { const r = await maybe(ctx, 'reminders'); if (!r) throw new Error('Reminders are not available'); const t = []; for (const i of data.items) t.push(await r.schedule(i)); return t; },
      undo: async (t, ctx) => { const r = await maybe(ctx, 'reminders'); for (const x of t || []) if (r) await r.cancel(x); } },

    { id: 'SKN-PHOTO', app: 'skin', kind: 'do', title: 'Monthly progress photo reminder', default: 'do', needs: ['skin'], when: { time: true },
      plan: async (_i, ctx) => { if (!skin.photos || (await skin.vaultState()) === 'none' || (await skin.settings()).photoRemind === false) return null; const n = await skin.photos.nudgeDue(); if (!n) return null; return { ref: 'photo-' + ctx.date.slice(0, 7), text: 'Photo reminder set', data: { at: time(ctx.date, '10:00'), text: 'Time for a progress photo', ref: 'skin-photo-' + ctx.date.slice(0, 7) } }; },
      apply: async (data, ctx) => { const r = await maybe(ctx, 'reminders'); if (!r) throw new Error('Reminders are not available'); return r.schedule(data); },
      undo: async (t, ctx) => { const r = await maybe(ctx, 'reminders'); if (r) await r.cancel(t); } },
  ];
}
