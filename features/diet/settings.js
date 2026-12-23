// Diet's settings page (Settings v2, SPEC §5 Diet): the rows that are Diet's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Diet's own rows still live in Diet's own settings sheet; they move here, one by one, with Diet's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'diet',
  groups: [],
  make: [],
  data: [],
};
