// Language and region is the one home of the first day of the week: a choice is handed to the apps that follow it (engines/time/civil.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from './region.js';
import { weekStartPref } from '../../engines/time/civil.js';

test('keep() hands the first day of the week to startOfWeek', () => {
  R.keep({ region: 'US', weekStart: 'sun' }); assert.equal(weekStartPref(), 'sun');
  R.keep({ region: 'GB', weekStart: 'mon' }); assert.equal(weekStartPref(), 'mon');
  R.keep({});
});
