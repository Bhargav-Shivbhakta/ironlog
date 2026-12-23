// Budget's settings page (Settings v2, SPEC §5 Budget): the rows that are Budget's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Budget's own rows still live in Budget's own settings sheet; they move here, one by one, with Budget's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'budget',
  groups: [],
  make: [],
  data: [],
};
