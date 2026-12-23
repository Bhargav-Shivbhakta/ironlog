// Pledge's settings page (Settings v2, SPEC §5 Pledge): the rows that are Pledge's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Pledge's own rows still live in Pledge's own settings sheet; they move here, one by one, with Pledge's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'pledge',
  groups: [],
  make: [],
  data: [],
};
