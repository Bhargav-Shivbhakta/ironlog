'use strict';
// The OLD Home Hub's top-level collections under users/{uid} (firestore.rules `legacyTop`, tools/release/legacy-paths.js LEGACY_TOP;
// test/... compares the three). While any of them holds data, the old Hub is in use with that login: account deletion must not run
// (release review H2), because erasing users/{uid} would erase the old Hub too. config/flags.oldHubRetired = true lifts the guard
// (docs/RELEASE.md "Retire the old Hub").
const LEGACY_TOP = ['apps', 'profiles', 'hub-profiles', 'schedule-profiles', 'skin-profiles', 'todo-profiles',
  'clock-profiles', 'budget-profiles', 'todo-shared', 'budget-shared'];
module.exports = { LEGACY_TOP };
