// Names shared by the engine files: the store's reserved fields (data/store/stamps.js) and the fixed record ids Diet keeps in `goals`.
export const RESERVED_FIELDS = ['owner', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt', 'lastChangeId', 'deleted', 'v'];
export const GOALS_IDS = { setup: 'setup', targets: 'targets', pace: 'pace', proposal: 'proposal', allergies: 'allergies', prefs: 'prefs', habits: 'habits', pin: 'pin', menus: 'menus', original: 'original' };
export const DEVICE_KEY = 'diet.mode';   // device-only: the safety-screen result (mode, version, date). Never in the store, analytics or AI prompts (C 2.2).
