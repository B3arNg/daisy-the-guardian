import test from 'node:test';
import assert from 'node:assert/strict';
import { byDeadline, localMinute, reminderDraft } from '../src/game/reminders.ts';

test('a one-time device-local minute becomes an absolute deadline, independently of room lighting', () => {
  const now = new Date(2035, 10, 8, 22, 58, 55);
  const due = new Date(2035, 10, 8, 22, 59);
  assert.deepEqual(reminderDraft('  Lấy bánh ra khỏi lò  ', localMinute(due), now.getTime()),
    { message: 'Lấy bánh ra khỏi lò', due_at: due.toISOString() });
});

test('reject empty messages, impossible dates, offsets masquerading as local time and elapsed minutes', () => {
  const now = new Date(2035, 10, 8, 20).getTime();
  assert.equal(reminderDraft(' \t ', '2036-02-29T12:00', now).field, 'message');
  assert.equal(reminderDraft('x'.repeat(241), '2036-02-29T12:00', now).field, 'message');
  for (const value of ['', 'bad', '2036-02-30T12:00', '2036-01-05T24:00', '2036-01-05T12:00Z',
    '0000-01-01T08:00', '2035-11-08T20:00', '2035-11-08T19:59']) {
    assert.equal(reminderDraft('Hẹn', value, now).field, 'time', value);
  }
});

test('a skipped daylight-saving minute is invalid and a repeated minute uses the native local offset', () => {
  const oldTimezone = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    assert.equal(reminderDraft('Hẹn', '2030-03-10T02:15', 0).field, 'time');
    assert.equal(reminderDraft('Hẹn', '2030-11-03T01:15', 0).due_at, '2030-11-03T05:15:00.000Z');
  } finally {
    if (oldTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = oldTimezone;
  }
});

test('schedule sorts absolute instants then stable IDs for reminders at the same minute', () => {
  const rows = [
    { id: 'c', due_at: '2040-08-04T17:00:00+07:00' },
    { id: 'a', due_at: '2040-08-04T10:00:00Z' },
    { id: 'b', due_at: '2040-08-04T09:00:00Z' },
  ];
  assert.deepEqual(rows.sort(byDeadline).map(r => r.id), ['b', 'a', 'c']);
});
