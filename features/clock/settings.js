// Clock's settings page (Settings v2, SPEC §5 Clock): the rows that are Clock's own. The template (features/settings/template.js) adds the groups every
// app shares: Notifications, Sharing, Make it yours (App icon), Automations, Data and About. Rows only (features/settings/rows.js).
// Stage 1 (the shared base): Clock's own rows still live in Clock's own settings sheet; they move here, one by one, with Clock's turn (stage 2 or 3).
export const SETTINGS = {
  app: 'clock',
  groups: [],
  make: [],
  data: [],
};
