// Calendar's settings page (Settings v2, SPEC §5 Calendar): the rows that are Calendar's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Calendar's own rows still live in Calendar's own settings sheet; they move here, one by one, with Calendar's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'calendar',
  groups: [],
  make: [],
  data: [],
};
