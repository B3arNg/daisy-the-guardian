import test from 'node:test';
import assert from 'node:assert/strict';
import {
  streak, lastNDays, filterLogs, groupByDay, summarize, dayLabel, dayPart, isSleepTime, countByCore,
} from '../src/game/stats.ts';
import { emotionWheel } from '../src/data/emotions.ts';
import { CORE_EMOTIONS, EMOTION_META, WORD_VI } from '../src/game/emotionMeta.ts';
import { authMessageVi } from '../src/lib/auth-messages.ts';

// Fixed local "now": Monday 23 Nov 2026, 15:00 local time.
const NOW = new Date(2026, 10, 23, 15, 0, 0);
let seq = 0;
const at = (daysAgo, hour, core = 'Joy') => ({
  id: `id-${seq++}`,
  created_at: new Date(2026, 10, 23 - daysAgo, hour, 0, 0).toISOString(),
  core_emotion: core,
  secondary_emotion: 'Cheerful',
  tertiary_emotion: 'Playful',
  notes: null,
});

test('streak counts consecutive days ending today', () => {
  assert.equal(streak([at(0, 9), at(1, 9), at(2, 9), at(4, 9)], NOW), 3);
});

test('streak survives through today when yesterday had a log', () => {
  assert.equal(streak([at(1, 9), at(2, 9)], NOW), 2);
});

test('streak is zero after a missed day', () => {
  assert.equal(streak([at(2, 9), at(3, 9)], NOW), 0);
  assert.equal(streak([], NOW), 0);
});

test('lastNDays buckets by local day, oldest first, with ties going to the newest log', () => {
  const logs = [at(0, 8, 'Sadness'), at(0, 12, 'Joy'), at(6, 10, 'Fear'), at(7, 10, 'Anger')];
  const week = lastNDays(logs, 7, NOW);
  assert.equal(week.length, 7);
  assert.equal(week[0].logs.length, 1); // six days ago
  assert.equal(week[0].dominant, 'Fear');
  assert.equal(week[6].logs.length, 2); // today
  assert.equal(week[6].dominant, 'Joy'); // 1-1 tie, Joy is newer
  assert.equal(week.flatMap(d => d.logs).length, 3); // seven days ago is outside
});

test('filterLogs ranges are calendar based and newest first', () => {
  const logs = [at(0, 1), at(0, 14), at(1, 23), at(6, 0), at(7, 23), at(29, 0), at(30, 23)];
  assert.equal(filterLogs(logs, { range: 'today', emotion: 'all' }, NOW).length, 2);
  assert.equal(filterLogs(logs, { range: '7d', emotion: 'all' }, NOW).length, 4);
  assert.equal(filterLogs(logs, { range: '30d', emotion: 'all' }, NOW).length, 6);
  assert.equal(filterLogs(logs, { range: 'all', emotion: 'all' }, NOW).length, 7);
  const sorted = filterLogs(logs, { range: 'all', emotion: 'all' }, NOW);
  assert.ok(new Date(sorted[0].created_at) > new Date(sorted[1].created_at));
});

test('filterLogs by emotion', () => {
  const logs = [at(0, 9, 'Joy'), at(0, 10, 'Fear'), at(1, 10, 'Fear')];
  assert.deepEqual(filterLogs(logs, { range: 'all', emotion: 'Fear' }, NOW).map(l => l.core_emotion), ['Fear', 'Fear']);
  assert.deepEqual(countByCore(logs), { Joy: 1, Fear: 2 });
});

test('groupByDay keeps one group per day, newest day first', () => {
  const groups = groupByDay([at(2, 9), at(0, 9), at(0, 18), at(2, 7)]);
  assert.deepEqual(groups.map(g => g.logs.length), [2, 2]);
  assert.ok(groups[0].date > groups[1].date);
});

test('summarize reports total, active days, top emotion and busiest day', () => {
  const week = lastNDays([at(0, 9, 'Joy'), at(0, 10, 'Joy'), at(3, 9, 'Sadness')], 7, NOW);
  const s = summarize(week);
  assert.equal(s.total, 3);
  assert.equal(s.activeDays, 2);
  assert.equal(s.top, 'Joy');
  assert.equal(s.topCount, 2);
  assert.equal(s.jointLeaders, 1);
  assert.equal(s.busiest.logs.length, 2);
});

test('the calendar distinguishes tied emotions from a single most frequent feeling', () => {
  const week = lastNDays([at(0, 9, 'Sadness'), at(0, 10, 'Fear'), at(0, 11, 'Joy')], 7, NOW);
  assert.equal(summarize(week).jointLeaders, 3);
  assert.equal(summarize(lastNDays([], 7, NOW)).jointLeaders, 0);
});

test('Vietnamese day labels and time of day', () => {
  assert.equal(dayLabel(new Date(2026, 10, 23, 1), NOW), 'Hôm nay');
  assert.equal(dayLabel(new Date(2026, 10, 22, 23), NOW), 'Hôm qua');
  assert.equal(dayLabel(new Date(2026, 10, 18, 12), NOW), 'Thứ Tư, 18/11');
  assert.equal(dayPart(new Date(2026, 0, 1, 6)), 'dawn');
  assert.equal(dayPart(new Date(2026, 0, 1, 12)), 'day');
  assert.equal(dayPart(new Date(2026, 0, 1, 18)), 'dusk');
  assert.equal(dayPart(new Date(2026, 0, 1, 2)), 'night');
  assert.equal(isSleepTime(new Date(2026, 0, 1, 23, 30)), true);
  assert.equal(isSleepTime(new Date(2026, 0, 1, 6, 0)), false);
});

test('every emotion in the wheel has Vietnamese labels and meta', () => {
  assert.deepEqual([...CORE_EMOTIONS].sort(), Object.keys(emotionWheel).sort());
  for (const core of CORE_EMOTIONS) {
    assert.ok(EMOTION_META[core].label, core);
    for (const [secondary, tertiaries] of Object.entries(emotionWheel[core])) {
      assert.ok(WORD_VI[secondary], `missing ${secondary}`);
      for (const t of tertiaries) assert.ok(WORD_VI[t], `missing ${t}`);
    }
  }
});

test('auth errors are translated, unknown ones pass through', () => {
  assert.equal(authMessageVi('Wrong username or password.'), 'Sai tên hoặc mật khẩu.');
  assert.equal(authMessageVi('Invalid login credentials'), 'Sai tên hoặc mật khẩu.');
  assert.match(authMessageVi('Too many sign-in attempts. Try again in a few minutes.'), /Đợi vài phút/);
  assert.match(authMessageVi('Password should be at least 6 characters.'), /6 ký tự/);
  assert.equal(authMessageVi('Something new'), 'Something new');
});
