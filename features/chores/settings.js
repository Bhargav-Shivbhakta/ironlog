// Chores's settings page (Settings v2, SPEC §5 Chores): the rows that are Chores's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Chores's own rows still live in Chores's own settings sheet; they move here, one by one, with Chores's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'chores',
  groups: [],
  make: [],
  data: [],
};
