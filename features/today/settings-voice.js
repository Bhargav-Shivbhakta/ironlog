// Voice (HUB-070..074): the browser's own speech to text, a "Hey Jarvis" wake word while the app is open, a tap-to-talk button and
// the spoken commands of the old Hub: add, tick, log water, open an app, a summary of the day.
import { ic, say, formSheet, head, list, sw, button, note, info } from './settings-ui.js';
import { APPS } from '../chrome.js';
import * as P from './settings-prefs.js';
import { saveQuick, timeIn } from './quick-add.js';
import { readDay, sentence } from './banner-data.js';

export const EXAMPLES = ['Add a task call the landlord', 'Add milk to my shopping list', 'Add a note the gate code is in the drawer', 'Tick buy stamps', 'Log a glass of water', 'Open Diet', 'What is my day'];
const WAKE = /\b(?:(?:hey|hi|ok|okay|hello)\s+)?(?:jarvis|jar\s?vis|jarvas|jervis|jarviz)\b[\s,.!]*/i;
const clean = (s) => String(s).trim().replace(/[.!?]+$/, '');
// words -> {do, ...} or null
export function command(said) {
  const q = clean(said).replace(WAKE, '').replace(/^(please|can you|could you)\s+/i, ''), t = q.toLowerCase(); let m;
  if (!t) return null;
  if (/^(stop listening|stop|go to sleep)$/.test(t)) return { do: 'stop' };
  if (/^(what can you do|help)$/.test(t)) return { do: 'help' };
  if (/(what('s| is) (my day|next)|how('s| is) my day|summary)/.test(t)) return { do: 'summary' };
  if (/^(go back|go home|close|back to today|show today)$/.test(t)) return { do: 'open', app: 'today' };
  if ((m = /^(?:open|show|go to)\s+(?:the\s+)?(.+?)(?:\s+app)?$/.exec(t))) { const w = m[1].replace(/[^a-z]/g, ''); const app = [...Object.keys(APPS), 'today', 'settings', 'apps', 'search'].find((k) => k === w || (APPS[k] && APPS[k][0].toLowerCase().replace(/[^a-z]/g, '') === w)); return app ? { do: 'open', app } : null; }
  if (/^(?:i\s+)?(?:(?:just\s+)?(?:drank|drink|had)|log|add)\s+(?:(?:a|an|one|some|my)\s+)?(?:(?:glass|cup|bottle)(?:\s+of\s+water)?|water)$/.test(t)) return { do: 'water', big: /bottle/.test(t) };
  if ((m = /^add\s+(.+?)\s+to\s+(?:my\s+|the\s+)?(?:shopping|grocery)(?:\s+list)?$/i.exec(q)) || (m = /^(?:buy|i need to buy)\s+(.+)$/i.exec(q))) return { do: 'add', dest: 'Grocery', title: m[1] };
  if ((m = /^(?:add\s+(?:a\s+)?note(?:\s+that)?|note)\s+(.+)$/i.exec(q))) return { do: 'add', dest: 'Notes', title: m[1] };
  if ((m = /^(?:add\s+(?:a\s+)?task(?:\s+to)?|add|remind me to)\s+(.+)$/i.exec(q))) return { do: 'add', dest: 'To-Do', title: m[1] };
  if ((m = /^(?:tick|tick off|complete|finish|mark)\s+(?:off\s+)?(.+?)(?:\s+(?:as\s+)?done)?$/i.exec(q))) return { do: 'tick', title: m[1] };
  return null;
}
// ----- free-form requests: the server's aiRun task `command.interpret` picks one of the commands below (the key stays on the server) -----
export const AI_COMMANDS = [{ id: 'add_task', args: ['title'] }, { id: 'add_grocery', args: ['title'] }, { id: 'add_note', args: ['title'] }, { id: 'tick_task', args: ['title'] },
  { id: 'log_water', args: ['size'] }, { id: 'open_app', args: ['app'] }, { id: 'day_summary', args: [] }, { id: 'stop_listening', args: [] }, { id: 'help', args: [] }];
export function fromAi(r) {
  const a = (r && r.args) || {}, title = String(a.title || '').trim(), add = (dest) => (title ? { do: 'add', dest, title } : null);
  switch (r && r.command) {
    case 'add_task': return add('To-Do'); case 'add_grocery': return add('Grocery'); case 'add_note': return add('Notes');
    case 'tick_task': return title ? { do: 'tick', title } : null;
    case 'log_water': return { do: 'water', big: /bottle|big|large/i.test(a.size || '') };
    case 'open_app': { const c = command('open ' + (a.app || '')); return c && c.do === 'open' ? c : null; }
    case 'day_summary': return { do: 'summary' }; case 'stop_listening': return { do: 'stop' }; case 'help': return { do: 'help' };
    default: return null;
  }
}
const OFF = 'AI is off: ';
export function aiOff(reason) {
  const r = String(reason || '');
  if (/consent/.test(r)) return OFF + 'you have not agreed to AI use yet.';
  if (/entitle/.test(r)) return OFF + 'your plan does not include it, and no key of your own is saved.';
  if (/cap|rate|resource-exhausted/.test(r)) return OFF + 'the AI allowance is used up for now.';
  if (/key|credit|failed-precondition/i.test(r)) return OFF + 'there is no working AI key.';
  if (/feature\.off|unavailable|not-found/.test(r)) return OFF + 'it is not switched on yet.';
  return 'The AI did not answer. Try one of the phrases.';
}
export async function askAi(hub, text) {
  if (!hub.call) return { why: OFF + 'there is no AI key yet.' };
  try {
    const r = await hub.call('aiRun', { task: 'command.interpret', input: { text: clean(text).slice(0, 200), commands: AI_COMMANDS } });
    if (!r || r.ok === false || r.source === 'rules') return { why: aiOff(r && (r.reason || r.code)) };
    return { command: fromAi(r.result) };
  } catch (e) { return { why: aiOff(`${e && e.code || ''} ${e && e.message || ''}`) }; }
}
export async function run(said, ctx) {
  let c = command(said);
  if (!c) {
    const hub = await ctx.hub(), missed = `I did not catch a command in “${clean(said)}”.`;
    if (!hub.ai || !(await hub.ai.load())) return say(missed, null, 'error');
    say('Thinking…');
    const r = await askAi(hub, said);
    if (!r.command) return say(r.why || missed, null, 'error');
    c = r.command;
  }
  if (c.do === 'stop') { P.set('voice', '0'); syncVoice(ctx); return say('Voice control is off'); }
  if (c.do === 'help') return openVoiceSheet(ctx);
  if (c.do === 'open') return ctx.open(c.app);
  const hub = await ctx.hub();
  const done = async (r) => { ctx.refresh(); say(r.msg, r.undo ? async () => { await r.undo(); ctx.refresh(); } : null); };
  if (c.do === 'summary') { const t = sentence(await readDay(hub, { owned: ctx.owned })); speak(t); return say(t); }
  if (c.do === 'water') { const w = await hub.engine('water'), r = await w.add(c.big ? 500 : 250); return done({ msg: `${c.big ? 500 : 250} ml of water logged`, undo: r?.undo }); }
  if (c.do === 'tick') {
    const t = await hub.engine('todo'), want = c.title.toLowerCase(), task = t.todayOpen().find((x) => x.title.toLowerCase().includes(want)) || t.tasks().find((x) => !x.done && !x.deleted && x.title.toLowerCase().includes(want));
    if (!task) return say(`No open task called “${c.title}”.`, null, 'error');
    const r = await t.tick(task.id); return r ? done({ msg: `${task.title} done`, undo: r.undo }) : say('That task could not be ticked.', null, 'error');
  }
  const time = timeIn(c.title);
  return done(await saveQuick(hub, { title: c.title, dest: c.dest, date: c.dest === 'To-Do' ? hub.today() : '', time, priority: 0, shared: false }));
}
const speak = (t) => { try { const s = window.speechSynthesis; if (s) { s.cancel(); s.speak(new SpeechSynthesisUtterance(t)); } } catch { /* silent */ } };

const Rec = () => window.SpeechRecognition || window.webkitSpeechRecognition;
export const supported = () => typeof window !== 'undefined' && !!Rec();
let live = null, once = null, fab = null, armed = 0;
function listener(ctx, { wake }) {
  const r = new (Rec())(); r.lang = navigator.language || 'en-US'; r.continuous = wake; r.interimResults = false;
  r.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (!e.results[i].isFinal) continue; const said = e.results[i][0].transcript;
      if (!wake) { run(said, ctx); continue; }
      if (WAKE.test(said)) { const rest = clean(said.slice(said.search(WAKE)).replace(WAKE, '')); if (rest) run(rest, ctx); else { armed = Date.now(); speak('Yes, what should I do?'); say('Listening. Say a command.'); } }
      else if (Date.now() - armed < 12000) { armed = 0; run(said, ctx); }
    }
  };
  r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { P.set('voice', '0'); say('The microphone is blocked. Allow it in your browser.', null, 'error'); syncVoice(ctx); } };
  return r;
}
export function talk(ctx) {
  if (!supported()) return say('This browser cannot listen. Try Chrome, Edge or Safari.', null, 'error');
  const resume = !!live; live?.abortAndStop(); once?.abort();
  once = listener(ctx, { wake: false }); once.onend = () => { once = null; if (resume || P.get('voice') === '1') syncVoice(ctx); };
  try { once.start(); say('Listening…'); } catch { say('The microphone did not start. Try again.', null, 'error'); }
}
// the wake word listener and the floating button follow the switch
export function syncVoice(ctx) {
  const on = P.get('voice') === '1' && supported();
  if (!on) { live?.abortAndStop(); live = null; fab?.remove(); fab = null; return; }
  if (!fab) { fab = document.createElement('button'); fab.type = 'button'; fab.className = 'btn btn--primary voice-fab'; fab.setAttribute('aria-label', 'Speak a command'); fab.innerHTML = ic('mic'); fab.addEventListener('click', () => talk(ctx)); document.body.append(fab); }
  if (live || once) return;
  const r = listener(ctx, { wake: true }); let stopped = false;
  r.abortAndStop = () => { stopped = true; try { r.abort(); } catch { /* not started */ } live = null; };
  r.onend = () => { if (!stopped && P.get('voice') === '1') setTimeout(() => { try { if (live === r) r.start(); } catch { /* already on */ } }, 600); };
  live = r; try { r.start(); } catch { live = null; }
}
export function openVoiceSheet(ctx) {
  return formSheet('Voice', async () => {
    const hub = await ctx.hub(), on = hub.ai ? await hub.ai.load(true) : false, sub = !hub.call ? OFF + 'there is no AI key yet. Use the phrases below.' : on ? 'AI picks the command when a phrase is not recognised. Only the sentence is sent.' : 'AI is off. Turn it on to say things your own way.';
    return (supported() ? '' : note('This browser cannot listen. Try Chrome, Edge or Safari.')) +
    list(sw('Listen for “Hey Jarvis”', '', 'v.wake', P.get('voice') === '1', !supported()) + sw('Understand free-form requests', sub, 'v.free', !!hub.call && on, !hub.call)) +
    button('v.talk', 'Tap to talk', 'btn--primary', 'mic', supported() ? '' : 'disabled') +
    `<label class="set-field"><span>Or type a command</span><input class="input" data-cmd data-enter="v.typed" autocomplete="off" placeholder="Open Diet"></label>` + button('v.typed', 'Run') +
    head('Things you can say') + list(EXAMPLES.map((e) => info(e)).join('')) + note('Your browser turns speech into text.');
  }, async (k, v, el, s) => {
    if (k === 'v.free') { const hub = await ctx.hub(), ai = await import('./settings-ai.js'); if (el.checked) { await s.close(true); await ai.consentScreen(ctx); return false; } await ai.setAi(ctx.identity, hub, false); return true; }
    if (k === 'v.wake') { P.set('voice', el.checked ? '1' : '0'); syncVoice(ctx); }
    else if (k === 'v.talk') { await s.close(true); talk(ctx); return false; }
    else if (k === 'v.typed') { const q = s.el.querySelector('[data-cmd]').value.trim(); if (!q) return false; await s.close(true); await run(q, ctx); return false; }
  });
}
