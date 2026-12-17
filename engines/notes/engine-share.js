// Sharing (N-12, N-13): a list or note is private ('me'), shared with the household ('household'), or shared in a circle ('circle:<cid>') with a buddy or a group of up to five.
// Moving between spaces keeps the same ids, so nothing is copied or lost. A locked note can never be shared. Words say plainly what each person will see.
import { LIM } from './config.js';
import { circleOf } from './io.js';

export function createShare(c, api) {
  const { S, change, why, head, itemsOf, io } = c, cc = () => c.d.circleClient || null;
  const label = (space) => (space === 'me' ? 'Only you' : space === 'household' ? 'Your household' : (S.circles.find((x) => 'circle:' + x.cid === space) || {}).name || 'A shared group');
  const circleOfSpace = (sp) => S.circles.find((x) => 'circle:' + x.cid === sp) || null;
  const family = (id) => [...S.recs.values()].filter((r) => r.id === id || ((r.type === 'item' || r.type === 'hist') && r.listId === id && !r.deleted));
  async function moveTo(id, to) {
    const h = head(id); if (!h) return why('That list is gone.'); if (!c.guard(h)) return false; if (h.space === to) return why('It is already there.');
    if (h.locked) return why('Locked notes cannot be shared. Take the lock off first.'); if (h.template) return why('A template is always private.');
    if (to === 'household' && c.d.hasHousehold && !c.d.hasHousehold()) return why('Join or create a household first.');
    if (to.startsWith('circle:')) { const k = circleOfSpace(to); if (!k) return why('That group is not available.'); if (!['owner', 'editor'].includes(k.role)) return why('You can only look at that group, not add to it.'); }
    if (h.space.startsWith('circle:') && !c.canWrite(h)) return why('You can only look at this list.');
    const recs = family(id).filter((r) => r.type !== 'hist'), hist = family(id).filter((r) => r.type === 'hist'), from = h.space;
    const copies = recs.map((r) => ({ ...r, space: to })); await io.run(copies.map((r) => ({ op: 'create', rec: r, data: io.clean(r) })));
    await io.run([...recs, ...hist].map((rec) => ({ op: 'hardDelete', rec }))); for (const r of hist) S.recs.delete(r.id); for (const r of recs) { r.space = to; }
    if (to !== 'household' && from === 'household') for (const r of recs) if (r.type === 'item') r.assignee = null;
    return { moved: true, from, to };
  }
  const A = {
    spaces: () => [{ space: 'me', label: 'Only you' }, ...(c.d.hasHousehold && !c.d.hasHousehold() ? [] : [{ space: 'household', label: 'Your household' }]), ...S.circles.map((k) => ({ space: 'circle:' + k.cid, label: k.name, role: k.role, members: k.members || 0 }))],
    spaceLabel: label,
    // what each person will see, in plain words
    sharingText: (id) => { const h = head(id); if (!h) return ''; const w = h.type === 'note' ? 'note' : 'list';
      if (h.locked) return 'Locked. Only you can open it, with your passcode or recovery key.'; if (h.space === 'me') return 'Only you can see this ' + w + '.';
      if (h.space === 'household') return 'Everyone in your household sees this ' + w + ' and can change it. Changes show up on their phones as they happen.';
      const k = circleOfSpace(h.space); return k ? 'People in "' + k.name + '" see this ' + w + '. ' + (k.role === 'viewer' ? 'You can look but not change it.' : 'Editors can change it; viewers can only look.') : 'Shared with a group.'; },
    share: (id, to) => { const h0 = head(id), from = h0 && h0.space; let r; return change(async () => { r = await moveTo(id, to); if (!r) return false; return r.to === 'me' ? 'Now only you can see "' + h0.title + '"' : 'Shared "' + h0.title + '" with ' + label(to); }).then((res) => { if (res && r) res.undo = async () => { const u = await change(() => moveTo(id, from)); if (!u) throw new Error(S.why); }; return res; }); },
    canWrite: (id) => c.canWrite(head(id)), roleOf: (id) => { const h = head(id); if (!h) return null; const k = circleOfSpace(h.space); return k ? k.role : 'owner'; },
    // ---- circles (server callables; plain messages and no side effects when off) ----
    circlesRefresh: async () => { const cl = cc(); if (!cl) return { ok: false, message: 'Sharing with others needs a connection.' }; const r = await cl.mine(); if (r.ok) S.circles = (r.circles || []).filter((x) => x.app === 'notes' || !x.app).map((x) => ({ cid: x.cid || x.id, name: x.name, role: x.role || 'viewer', members: x.members ? x.members.length || x.members : 0, owner: !!x.owner })); return r; },
    circleCreate: async (name) => { const cl = cc(); if (!cl) return { ok: false, message: 'Sharing with others needs a connection.' }; if (!String(name || '').trim()) return { ok: false, message: 'Give the group a name.' }; const r = await cl.create({ name }); if (r.ok) await A.circlesRefresh(); return r; },
    circleInvite: async (cid, role = 'editor') => { const cl = cc(); return cl ? cl.invite({ cid, role }) : { ok: false, message: 'Sharing with others needs a connection.' }; },
    circlePreview: async (code) => { const cl = cc(); return cl ? cl.preview({ code }) : { ok: false, message: 'Sharing with others needs a connection.' }; },
    circleJoin: async (code) => { const cl = cc(); if (!cl) return { ok: false, message: 'Sharing with others needs a connection.' }; const r = await cl.accept({ code }); if (r.ok) { await A.circlesRefresh(); await c.load(); } return r; },
    circleLeave: async (cid, deleteMine = false) => { const cl = cc(); if (!cl) return { ok: false, message: 'Sharing with others needs a connection.' }; const r = await cl.leave({ cid, deleteMine }); if (r.ok) { await A.circlesRefresh(); await c.load(); } return r; },
    circleRemove: async (cid, uid) => { const cl = cc(); return cl ? cl.remove({ cid, uid }) : { ok: false, message: 'Sharing with others needs a connection.' }; },
    circleRole: async (cid, uid, role) => { const cl = cc(); return cl ? cl.role({ cid, uid, role }) : { ok: false, message: 'Sharing with others needs a connection.' }; },
    circleClose: async (cid) => { const cl = cc(); if (!cl) return { ok: false, message: 'Sharing with others needs a connection.' }; const r = await cl.close({ cid }); if (r.ok) { await A.circlesRefresh(); await c.load(); } return r; },
    // who wrote a list in a group, so the screen can offer Report and Block (never for your own, or a list that is not in a group)
    sharedBy: (id) => { const h = head(id), r = h && S.recs.get(id); if (!h || !circleOf(h.space)) return null; const by = r.createdBy || r._by || null; if (!by || by === c.me()) return null; const p = c.people().find((x) => x.id === by); return { circle: label(h.space), by, name: p ? p.name : 'the person who made it' }; },
    report: async (id, reason, note) => { const cl = cc(); return cl ? cl.report({ targetId: id, reason, note }) : { ok: false, message: 'Reporting needs a connection.' }; },
    block: async (uid) => { const cl = cc(); return cl ? cl.block({ uid }) : { ok: false, message: 'Blocking needs a connection.' }; },
    unblock: async (uid) => { const cl = cc(); return cl ? cl.unblock({ uid }) : { ok: false, message: 'Blocking needs a connection.' }; },
    circles: () => S.circles.slice(), maxMembers: 5,
  };
  void itemsOf; void circleOf; void LIM;
  return A;
}
