// Who can do what on a shared list (sharing-model.md "Shape B": Owner, Editor, Viewer), in plain words, and the checks the screens need. The server enforces the same rules.
export const ROLES = { owner: 'Owner', editor: 'Editor', viewer: 'Viewer' };
export const CAN = { owner: ['see', 'add', 'edit', 'tick', 'delete', 'assign', 'invite', 'remove', 'close'], editor: ['see', 'add', 'edit', 'tick', 'delete', 'assign'], viewer: ['see'] };
export const can = (role, action) => (CAN[role] || []).includes(action);
export const LIMITS = { buddy: 2, group: 5, invitesPerDay: 5, listsPerApp: 5 };
export const kindOf = (members) => (members <= LIMITS.buddy ? 'buddy' : 'group');
// the sentence the person reads before sending an invite
export function invitePreview(role, listName) {
  if (!ROLES[role] || role === 'owner') return null;
  const what = '"' + String(listName || 'this list').slice(0, 60) + '"';
  return role === 'editor' ? `They will see ${what} and everything in it. They can add, change, tick and delete tasks and give tasks to anyone in the list. They will not see your other lists, your weight, your money or anything else in the app. You can see who changed what, and undo it for 30 days.`
    : `They will see ${what} and everything in it. They cannot change anything. They will not see your other lists or anything else in the app.`;
}
export const canInvite = (members, role) => can(role, 'invite') && members < LIMITS.group;
export const assignable = (members, role) => (can(role, 'assign') ? members : []);
// a list in the household is open to both people; a list with a circle follows the role; a personal list is private (shared by level, outside this file)
export const roleFor = (list, me, circle) => (!list || !list.circleId ? (list && list.shared ? 'editor' : 'owner') : (circle && circle.members && circle.members[me]) || null);
export const addComment = (comments, { by, text, at }, id) => [...(comments || []), { id, by, text: String(text).trim().slice(0, 500), at }].slice(-50);
