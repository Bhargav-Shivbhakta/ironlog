// Water's settings page (Settings v2, SPEC §5 Water): the rows that are Water's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Water's own rows still live in Water's own settings sheet; they move here, one by one, with Water's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'water',
  groups: [],
  make: [],
  data: [],
};
