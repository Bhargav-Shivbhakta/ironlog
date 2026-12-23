// Notes's settings page (Settings v2, SPEC §5 Notes): the rows that are Notes's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Notes's own rows still live in Notes's own settings sheet; they move here, one by one, with Notes's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'notes',
  groups: [],
  make: [],
  data: [],
};
