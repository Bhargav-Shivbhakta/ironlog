// App screens, part A: the tools page, People and you (CHR-001, 013, 014, 110), Backup and restore (CHR-111..113), Connections (the three service switches), Link to Schedule (CHR-075, 076).
import { sec, list, li, t2, rowBtn, note, err, empty, onOff, field, input, checkRow, ic, esc, btn, av, shortDay } from './app-html.js';
import { SERVICE_NAMES } from '../../engines/chores/services.js';
import { fmtShort } from '../../engines/chores/rules.js';

const LOOKS = { precision: 'Quiet precision', almanac: 'Almanac', daylight: 'Daylight' };
const SVC_ICON = { weather: 'cloud-sun', proof: 'camera', helper: 'link' };
const SVC_WHAT = { weather: 'Move outdoor chores to a better day.', proof: 'Add a photo when you tick a chore.', helper: 'Let a cleaner or a child tick chores with no account.' };

export const views = {
  hub: (m, D) => ({ t: 'Chores tools', sub: 'Everything beyond the daily list', b: sec('chart-column', 'Look back', '', list([rowBtn('page|history', 'chart-column', 'History and performance', 'Who did what, a heat map and every tick'), rowBtn('fair.open', 'users', 'Fair share', 'Who does how much')])) +
    sec('home', 'The home', '', list([rowBtn('page|people', 'user', 'People and you', 'Who is in this home'), rowBtn('setup.open', 'house', 'Set up your rooms', 'Chores for each room'), rowBtn('page|season', 'leaf', 'Seasons and projects', D.resting ? D.resting + ' resting now' : 'Chores for one time of year'), rowBtn('hold.open', 'clock', 'Pause chores', 'For a trip or a break')])) +
    sec('bell', 'Help along the way', '', list([rowBtn('rem.open', 'bell', 'Reminders', 'Before and after a chore is due'), rowBtn('am.open', 'zap', 'Automations', 'Do it, Ask me or Off'), rowBtn('ins.open', 'sparkles', 'Insights', 'Plain advice'), rowBtn('page|weather', 'cloud-sun', 'Weather', D.wx || 'Outdoor chores by the forecast'), rowBtn('page|points', 'trophy', 'Points and rewards', D.pts ? 'On' : 'Off')])) +
    sec('link', 'Share and keep', '', list([rowBtn('page|helpers', 'link', 'Helper links', 'A cleaner or a child, no account'), rowBtn('page|backup', 'download', 'Backup and restore', 'Save a copy of everything'), rowBtn('page|services', 'layout-grid', 'Connections', 'Weather, photos and helper links')]) )}),

  people: (m, D) => {
    const me = D.members.find((x) => x.me), cards = D.members.map((p) => li(`${av(p.name, p.idx, p.me)}${t2(p.me ? p.name + ' (you)' : p.name, `${p.assigned} ${p.assigned === 1 ? 'chore' : 'chores'} · ${p.done30} done in 30 days` + (p.streak > 1 ? ` · ${p.streak} days in a row` : ''))}` +
      `<button type="button" class="lnk" data-act="c.who.view|${esc(p.id)}" aria-label="See ${esc(p.name)}’s chores">See chores</button>` + (D.members.length > 1 && p.assigned ? `<button type="button" class="lnk lnk--quiet" data-act="c.hand.pick|${esc(p.id)}" aria-label="Hand over ${esc(p.name)}’s chores">Hand over</button>` : ''))).join('');
    const hand = D.hand ? sec('users', 'Hand over ' + D.hand.name + '’s chores', '', `<div class="chips" role="group" aria-label="Hand over to">${D.members.filter((x) => x.id !== D.hand.id).map((x) => `<button type="button" class="chip" data-act="c.hand.go|${esc(D.hand.id)}~${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div><p class="note">${ic('info', 'icon--s')}Chores shared with someone else stay shared. Undo is in the message.</p>`) : '';
    return { t: 'People and you', sub: 'Who is in this home', b: sec('user', 'You', '', list([li(`${av(me.name, me.idx, true)}${t2('You are ' + me.name, 'Your ticks and chores are saved under this name.')}`)])) +
      sec('sun', 'Look', '', list([li(t2(LOOKS[D.look] || 'Quiet precision', 'Follows the Hub. Change it in Settings.') + `<button type="button" class="lnk" data-act="nav|settings">Settings</button>`)])) +
      sec('users', 'People in this home', D.members.length, list([cards])) + hand + err(D.err) + (D.invite ? `<p class="note">${ic('info', 'icon--s')}${esc(D.invite)}</p>` : ''),
      f: btn('invite', 'Invite someone', 'btn--secondary', 'user-plus') };
  },

  backup: (m, D) => ({ t: 'Backup and restore', sub: D.counts.chores + ' chores · ' + D.counts.history + ' ticks', b:
    sec('download', 'Save a copy', '', `<p class="note">${ic('info', 'icon--s')}One file with every chore and every tick. Keep it somewhere safe.</p><div class="btnrow">${btn('backup.save', 'Save a backup file', 'btn--primary', 'download')}</div>`) +
    sec('upload', 'Restore from a file', '', `<div class="fld"><label for="bk-file">Choose a backup file</label><input class="input" id="bk-file" type="file" accept="application/json,.json" data-chg="c.backup.file"></div>` + err(D.err) +
      (D.pending ? `<p class="cline">This file has <b>${D.pending.chores}</b> chores and <b>${D.pending.history}</b> ticks. It <b>replaces everything</b> you have now. A safety copy is kept so you can undo.</p><div class="btnrow">${btn('restore.go', 'Replace everything', 'btn--primary', 'check')}${btn('restore.cancel', 'Cancel', 'btn--secondary', 'x')}</div>` : '')) +
    sec('rotate-ccw', 'Undo the last restore', '', D.safety ? `<p class="note">${ic('info', 'icon--s')}A safety copy of what you had before the last restore is kept.</p><div class="btnrow">${btn('restore.undo', 'Put the old data back', 'btn--secondary', 'rotate-ccw')}</div>` : empty('Nothing to undo. A safety copy is made each time you restore.')) }),

  services: (m, D) => ({ t: 'Connections', sub: 'Off until the server has the key', b: sec('layout-grid', 'Services', '', list(['weather', 'proof', 'helper'].map((k) => { const s = D.status[k];
    return `<li class="am"><span class="t"><span>${ic(SVC_ICON[k], 'icon--s')} ${esc(SERVICE_NAMES[k])}</span><small>${esc(s.state === 'nokey' ? s.text : SVC_WHAT[k])}</small></span></li>` + (s.state === 'nokey' ? '' : `<li class="am-c">${onOff('svc.' + k, s.state === 'on', SERVICE_NAMES[k])}</li>`); }))) + note('Each one is switched off until the server has its key. Chores works fully without them.') }),

  link: (m, D) => {
    const r = D.row; if (!r) return { t: 'Link to Schedule', b: empty('This chore is gone.') };
    const cur = (r.links || []).map((l) => li(t2(D.names[l.profile + '|' + l.scheduleChoreId] || l.scheduleChoreId, l.profile) + `<button type="button" class="lnk lnk--quiet" data-act="c.link.off|${esc(l.profile)}~${esc(l.scheduleChoreId)}" aria-label="Unlink ${esc(D.names[l.profile + '|' + l.scheduleChoreId] || l.scheduleChoreId)}">Unlink</button>`));
    const blocks = D.blocks ? (D.blocks.length ? list(D.blocks.map((b) => checkRow('link.tog|' + esc(b.profile) + '~' + esc(b.id), D.sel.has(b.profile + '|' + b.id), b.name, b.profile))) : empty('Schedule has no blocks yet.'))
      : field('lk-kw', 'Name of the Schedule block', input('lk-kw', 'link.kw', D.kw, 'Tidy up')) + note('Schedule is not connected here. Type the block name and the chore follows it.');
    return { t: 'Link to Schedule', sub: r.name, b: sec('link', 'Linked now', cur.length, cur.length ? list(cur) : empty('Not linked to a Schedule block.')) +
      sec('calendar-days', D.blocks ? 'Blocks (tick every one that applies)' : 'Block', '', blocks) +
      sec('clock', 'Only on days the block is planned', '', `<p class="note">${ic('info', 'icon--s')}${D.only ? 'Due only on days the block is in your Schedule.' : 'Due as usual. Ticking either one ticks both.'}</p>${onOff('link.only', D.only, 'Only on days the block is planned')}`) + err(D.err),
      f: btn('link.save', 'Save the link', 'btn--primary', 'check') };
  },
};

export function prepare({ m, eng }) {
  const memberRows = async (D0) => { const b = m.b, ids = m.people(); return ids.map((id, idx) => ({ id, idx, name: m.real(id), me: id === m.me(), assigned: (b.people_stats[id] || {}).assignedCount || 0, done30: (b.people_stats[id] || {}).last30 || 0, streak: (b.people_stats[id] || {}).streak || 0 })); };
  return {
    hub: async () => ({ resting: (await eng.season.resting()).length, pts: (await eng.points.get()).on }),
    people: async (arg, D) => { await m.load(); return { members: await memberRows(), look: (typeof document !== 'undefined' && document.documentElement.dataset.look) || 'precision', hand: null, invite: D.invite || '', err: '' }; },
    backup: async (arg, D) => { const e = await eng.backup.export(); return { counts: { chores: e.data.chores.length, history: e.data.history.length }, safety: await eng.backup.hasSafety(), pending: null, err: '' }; },
    services: async () => ({ status: await eng.services.status() }),
    link: async (id) => {
      const row = m.rowOf(id), blocks = m.blocks ? await Promise.resolve(m.blocks()).catch(() => null) : null, names = {}, sel = new Set(); (blocks || []).forEach((b) => { names[b.profile + '|' + b.id] = b.name; });
      (row.links || []).forEach((l) => sel.add(l.profile + '|' + l.scheduleChoreId));
      return { id, row, blocks, names, sel, kw: row.sync && row.sync.keyword ? [].concat(row.sync.keyword).join(', ') : '', only: !!row.sync, err: '', profile: row.sync ? row.sync.profile : (blocks && blocks[0] ? blocks[0].profile : m.name(m.me())) };
    },
  };
}
void fmtShort; void shortDay;
