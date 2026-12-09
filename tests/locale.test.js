import { test } from 'node:test';
import assert from 'node:assert/strict';

// Simulate a browser whose locale is en-US (12-hour clock): locale-less Intl formatters default to en-US.
const Real = Intl.DateTimeFormat;
Intl.DateTimeFormat = function (locale, options) { return new Real(locale ?? 'en-US', options); };
const { kickoffTime } = await import('../app/lib/day.js?locale=en-US');
Intl.DateTimeFormat = Real;

test('F1: kickoff times are 24-hour HH:mm even in an en-US browser', () => {
  assert.equal(kickoffTime(new Date(2026, 11, 9, 19, 45).toISOString()), '19:45');
  assert.equal(kickoffTime(new Date(2026, 11, 9, 7, 5).toISOString()), '07:05');
  assert.equal(kickoffTime(new Date(2026, 11, 9, 0, 0).toISOString()), '00:00');
});

test('A2: 12-hour mode on request', async () => {
  const day = await import('../app/lib/day.js?mode=12');
  day.setTimeFormat('12');
  assert.equal(day.kickoffTime(new Date(2026, 11, 9, 19, 45).toISOString()), '7:45 PM');
  day.setTimeFormat('24');
  assert.equal(day.kickoffTime(new Date(2026, 11, 9, 19, 45).toISOString()), '19:45');
});
