// Training's settings page (Settings v2, SPEC §5 Training): the rows that are Training's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Training's own rows still live in Training's own settings sheet; they move here, one by one, with Training's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'training',
  groups: [],
  make: [],
  data: [],
};
