// Grocery's settings page (Settings v2, SPEC §5 Grocery): the rows that are Grocery's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Grocery's own rows still live in Grocery's own settings sheet; they move here, one by one, with Grocery's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'grocery',
  groups: [],
  make: [],
  data: [],
};
