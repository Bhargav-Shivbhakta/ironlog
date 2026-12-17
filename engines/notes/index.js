// Notes and lists engine. `createNotes(deps)`: see engine.js for deps. Pure rules live in the sibling files.
// Heavy modules (sections, crypto, exchange, capture, legacy, adapters, ai) are loaded on first use; import them by file name from engines/notes/ if you need them directly.
export { createNotes, M, KIND, LIM } from './engine.js';
export * as list from './list.js';
export * as rank from './rank.js';
export * as dates from './dates.js';
export * as search from './search.js';
export * as tags from './tags.js';
export * as reset from './reset.js';
export * as reminders from './reminders.js';
export * as automations from './automations.js';
export * as starters from './starters.js';
export * as text from './text.js';
