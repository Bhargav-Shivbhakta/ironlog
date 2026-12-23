// Skin's settings page (Settings v2, SPEC §5 Skin): the rows that are Skin's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Skin's own rows still live in Skin's own settings sheet; they move here, one by one, with Skin's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'skin',
  groups: [],
  make: [],
  data: [],
};
