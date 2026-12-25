// Capture without the keyboard (T-11, T-12, T-26): a spoken or pasted dump becomes a checklist of tasks; a shared link, an email or a command URL becomes one task.
// Rules first (works with no AI and no network); the AI client, when on, only splits better. Always a preview first: nothing is saved until the person confirms.
import { parse } from './parse.js';
import { newTask } from './model.js';

// words that start a new task in a spoken run-on ("call the plumber thursday, buy rice and ask sam about the parcel")
const VERBS = 'add arrange ask bake bring book buy call cancel change check clean collect confirm cook copy order download draft email empty feed file find finish fix get give go handle hang help invite join know kick leave look make message move organise organize pack pay pick plan plant post prepare print pull put read register remind renew reply reschedule respond return review schedule send sew shop sign sort speak start study submit take talk tell text throw tidy update upload visit wash watch water wipe write'.split(' ');
const BULLET = /^\s*(?:[-*•–—]|\d{1,2}[.)])\s+/;
const MONTHLIKE = /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|\d)/i;
// pieces of a dump, in order. Lines, bullets and semicolons always split; a comma or "and" splits only when what follows starts with a verb.
export function splitDump(text, extraVerbs = []) {
  const verbs = new Set([...VERBS, ...extraVerbs.map((v) => String(v).toLowerCase())]), out = [];
  for (const line of String(text || '').replace(/\r/g, '').split(/\n+|;/)) {
    const l = line.replace(BULLET, '').trim(); if (!l) continue;
    const pieces = l.split(/\s*(?:,\s*(?:and\s+|then\s+)?|\s+and\s+then\s+|\s+then\s+|\s+and\s+|\.\s+)(?=\S)/i); let cur = '';
    // a boundary is real only if the next piece starts with a verb; otherwise it was part of the same task ("milk, eggs and bread")
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i].trim(); if (!p) continue;
      const first = (p.toLowerCase().match(/^[a-z']+/) || [''])[0], startsNew = verbs.has(first) && !MONTHLIKE.test(p);
      if (!cur) cur = p; else if (startsNew) { out.push(cur); cur = p; } else cur += ', ' + p;
    }
    if (cur) out.push(cur);
  }
  return out.map((s) => s.replace(/[\s,.;]+$/, '')).filter((s) => s.length > 1).slice(0, 25);
}
// each piece through the parser, ready to show with its chips and to add. ctx: {today, nowMin, me, people, lists, tasks}
export function preview(text, ctx, o = {}) {
  return splitDump(text, o.verbs).map((raw, i) => { const p = parse(raw, ctx); return { i, raw, parsed: p, chips: p.chips, task: newTask(p, { today: ctx.today, me: ctx.me, defaultToday: false, order: Date.now() + i }) }; });
}
// what the AI client returned ({title, due, time, priority}) -> the same preview shape
export function previewFromAi(tasks, ctx) {
  return tasks.map((a, i) => { const p = parse(a.title, ctx); if (a.due && !p.due) p.due = a.due; if (a.time && !p.time) p.time = a.time; if (a.priority && !p.pri) p.pri = a.priority;
    return { i, raw: a.title, parsed: p, chips: p.chips, task: newTask(p, { today: ctx.today, me: ctx.me, order: Date.now() + i }), ai: true }; });
}
const URL_RE = /https?:\/\/[^\s<>"]+/i;
// Android share target: the page gets title, text and url
export function fromShare({ title, text, url }, ctx) {
  const link = url || (URL_RE.exec(String(text || '')) || [])[0] || '', body = String(text || '').replace(link, '').trim(), head = String(title || '').trim() || body.split('\n')[0] || link;
  const p = parse(head.slice(0, 200), ctx); const t = newTask(p, { today: ctx.today, me: ctx.me }); t.link = link.slice(0, 500); t.notes = body && body !== head ? body.slice(0, 1000) : ''; return t;
}
// shared from another app (the "Shared to Wrenna" picker): a title or a link is one task, the link and the other words kept on it; lines with no link are a task a line
export function previewShared({ title = '', text = '', url = '' } = {}, ctx) {
  if (!url && String(text).split(/\n+/).filter((l) => l.trim()).length > 1) return preview(text, ctx);
  const task = fromShare({ title, text, url }, ctx); if (!task.title) return [];
  const link = task.link, head = String(title || '').trim() || String(text || '').replace(link, '').trim().split('\n')[0] || link;          // what fromShare read the title from
  if (head === link) task.title = link.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '').slice(0, 200);          // a bare link: its address, as written (not "Https://…")
  return [{ i: 0, raw: head, parsed: null, chips: [...parse(head.slice(0, 200), ctx).chips, ...(link ? [{ label: 'With the link' }] : [])], task }];
}
// email-in: subject becomes the title (Fwd:/Re: removed), the body the notes, the first link the link
export function fromEmail({ subject, body, from }, ctx) {
  const title = String(subject || '').replace(/^\s*(?:(?:fwd?|re|fw)\s*:\s*)+/i, '').trim() || 'Email', p = parse(title, ctx), t = newTask(p, { today: ctx.today, me: ctx.me });
  const text = String(body || '').replace(/\r/g, '').trim(); t.notes = text.slice(0, 1500); t.link = (URL_RE.exec(text) || [''])[0].slice(0, 500); t.from = { app: 'email' };
  void from; return t;
}
// an email copied and pasted whole ("Subject: …" near the top): its parts, or null when it is an ordinary list
export function pastedEmail(text) {
  const lines = String(text || '').replace(/\r/g, '').split('\n'), head = lines.slice(0, 8), at = head.findIndex((l) => /^\s*subject\s*:/i.test(l)); if (at < 0) return null;
  let end = at; head.forEach((l, i) => { if (/^\s*(from|to|date|sent|cc|subject)\s*:/i.test(l)) end = Math.max(end, i); });
  const pick = (k) => ((head.find((l) => new RegExp('^\\s*' + k + '\\s*:', 'i').test(l)) || '').replace(/^[^:]*:\s*/, '')).trim();
  return { subject: pick('subject'), from: pick('from'), body: [pick('from') ? 'From ' + pick('from') : '', ...lines.slice(end + 1)].join('\n').trim() };
}
// iOS Shortcut or Siri: /do?cmd=add%20buy%20milk%20tomorrow  ->  the text to put in the add field
export function fromCommand(url) {
  let cmd = ''; try { cmd = new URL(url, 'https://x.invalid').searchParams.get('cmd') || ''; } catch { return null; }
  cmd = cmd.replace(/^\s*(?:add|new task|create|remind me to|remind me|todo|task)\s*:?\s+/i, '').trim(); return cmd ? cmd.slice(0, 300) : null;
}
export { VERBS };
