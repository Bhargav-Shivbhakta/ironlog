// Schedule's settings page (Settings v2, SPEC §5 Schedule): the rows that are Schedule's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Schedule's own rows still live in Schedule's own settings sheet; they move here, one by one, with Schedule's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'schedule',
  groups: [],
  make: [],
  data: [],
};
