// The door's entry: only what opening the app needs. The rest (templates, stats, reminders, share, backup, AI and photo adapters) is in more.js and loaded with the sheets.
export * from './core.js';
export { SRC, SRC_GROUPS, TYPES, NEEDS, srcText, sourceDefaults, DEFAULT_TITLES, checkSource, evaluate, planPath, planExpected } from './sources.js';
export { loadFacts, needsOf, earliest } from './readers.js';
export { createPledge, BIN_DAYS } from './engine.js';
export { FORFEIT_APPS, DEFAULTS } from './engine-extra.js';
export { rules as automationRules } from './automations.js';
