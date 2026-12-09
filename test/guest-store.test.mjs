import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GUEST_USER_ID, createLocalRoomClient, createMemoryStorage, guestDataCounts, hasGuestData,
  removeGuestKeys, snapshotGuestData,
} from '../src/lib/local-room/guest-store.ts';

const STARTERS = ['Phở', 'Bún chả', 'Cơm tấm'];
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const fresh = () => {
  const storage = createMemoryStorage();
  const client = createLocalRoomClient(storage, { now: () => new Date('2026-12-09T03:00:00.000Z') });
  return { storage, client };
};

test('a diary page written as a guest comes back on the next read, newest first', async () => {
  const { client } = fresh();
  for (const n of [1, 2]) {
    const { error } = await client.from('emotion_logs').insert({ id: uuid(n), user_id: GUEST_USER_ID, core_emotion: 'joy', created_at: `2026-12-0${n}T00:00:00.000Z` });
    assert.equal(error, null);
  }
  const { data } = await client.from('emotion_logs').select('*').eq('user_id', GUEST_USER_ID).order('created_at', { ascending: false });
  assert.deepEqual(data.map(row => row.id), [uuid(2), uuid(1)]);
});

test('a repeated diary id is a 23505, like the database', async () => {
  const { client } = fresh();
  const row = { id: uuid(1), user_id: GUEST_USER_ID, core_emotion: 'joy' };
  await client.from('emotion_logs').insert(row);
  const { error } = await client.from('emotion_logs').insert(row);
  assert.equal(error.code, '23505');
});

test('rows of another owner are refused', async () => {
  const { client } = fresh();
  const { error } = await client.from('emotion_logs').insert({ id: uuid(1), user_id: uuid(99), core_emotion: 'joy' });
  assert.equal(error.code, '42501');
});

test('the starter menu is planted once and a later call keeps the edited menu', async () => {
  const { client } = fresh();
  await client.rpc('open_room_meal_list', { starter_names: STARTERS });
  const first = await client.from('room_meals').select('id,name').eq('user_id', GUEST_USER_ID);
  assert.deepEqual(first.data.map(m => m.name).sort(), [...STARTERS].sort());
  await client.from('room_meals').delete().eq('id', first.data[0].id);
  await client.rpc('open_room_meal_list', { starter_names: STARTERS });
  const second = await client.from('room_meals').select('id,name').eq('user_id', GUEST_USER_ID);
  assert.equal(second.data.length, STARTERS.length - 1);
});

test('meals are unique by lower-case name and choices need a live dish', async () => {
  const { client } = fresh();
  await client.rpc('open_room_meal_list', { starter_names: STARTERS });
  const dup = await client.from('room_meals').insert({ id: uuid(5), user_id: GUEST_USER_ID, name: 'PHỞ'.toLowerCase().replace('phở', 'phở') });
  assert.equal(dup.error.code, '23505');
  const { data: meals } = await client.from('room_meals').select('id,name').eq('user_id', GUEST_USER_ID);
  const ok = await client.from('room_meal_choices').insert({ id: uuid(7), user_id: GUEST_USER_ID, meal_id: meals[0].id, meal_name: meals[0].name });
  assert.equal(ok.error, null);
  const bad = await client.from('room_meal_choices').insert({ id: uuid(8), user_id: GUEST_USER_ID, meal_id: meals[0].id, meal_name: 'Món khác' });
  assert.equal(bad.error.code, '42501');
  const { data: choices } = await client.from('room_meal_choices').select('id,meal_name,chosen_at').eq('user_id', GUEST_USER_ID);
  assert.equal(choices.length, 1);
  assert.equal(choices[0].chosen_at, '2026-12-09T03:00:00.000Z');
});

test('ideas, reminders, period days and the jar name round-trip', async () => {
  const { client } = fresh();
  await client.from('room_idea_slips').insert({ id: uuid(1), user_id: GUEST_USER_ID, jar: 'jar-go', idea: 'Đà Lạt' });
  const slips = await client.from('room_idea_slips').select('*').eq('user_id', GUEST_USER_ID);
  assert.equal(slips.data.length, 1);
  const bad = await client.from('room_idea_slips').insert({ id: uuid(2), user_id: GUEST_USER_ID, jar: 'nope', idea: 'x' });
  assert.ok(bad.error);

  await client.from('room_reminders').insert({ id: uuid(3), user_id: GUEST_USER_ID, message: 'Uống nước', due_at: '2026-12-10T01:00:00.000Z' });
  const rem = await client.from('room_reminders').select('*').eq('user_id', GUEST_USER_ID);
  assert.equal(rem.data[0].message, 'Uống nước');
  await client.from('room_reminders').delete().eq('id', uuid(3));
  assert.equal((await client.from('room_reminders').select('*').eq('user_id', GUEST_USER_ID)).data.length, 0);

  await client.from('period_days').insert({ user_id: GUEST_USER_ID, day: '2026-12-01' });
  const days = await client.from('period_days').select('day').eq('user_id', GUEST_USER_ID).gte('day', '2026-11-01').lte('day', '2026-12-31');
  assert.deepEqual(days.data, [{ day: '2026-12-01' }]);

  await client.from('room_jar_topics').upsert({ user_id: GUEST_USER_ID, topic: 'Bí mật' });
  const topic = await client.from('room_jar_topics').select('topic').eq('user_id', GUEST_USER_ID).maybeSingle();
  assert.equal(topic.data.topic, 'Bí mật');
});

test('snapshot counts ignore the untouched starter menu and an empty jar name', async () => {
  const { storage, client } = fresh();
  await client.rpc('open_room_meal_list', { starter_names: STARTERS });
  assert.equal(hasGuestData(snapshotGuestData(storage), STARTERS), false);
  await client.from('emotion_logs').insert({ id: uuid(1), user_id: GUEST_USER_ID, core_emotion: 'joy' });
  const snap = snapshotGuestData(storage);
  assert.equal(hasGuestData(snap, STARTERS), true);
  assert.equal(guestDataCounts(snap, STARTERS).diary, 1);
});

test('an edited menu counts as guest data', async () => {
  const { storage, client } = fresh();
  await client.rpc('open_room_meal_list', { starter_names: STARTERS });
  await client.from('room_meals').insert({ id: uuid(9), user_id: GUEST_USER_ID, name: 'Bánh mì' });
  assert.equal(hasGuestData(snapshotGuestData(storage), STARTERS), true);
});

test('removeGuestKeys removes only what the snapshot read', async () => {
  const { storage, client } = fresh();
  await client.from('emotion_logs').insert({ id: uuid(1), user_id: GUEST_USER_ID, core_emotion: 'joy' });
  const snap = snapshotGuestData(storage);
  await client.from('emotion_logs').insert({ id: uuid(2), user_id: GUEST_USER_ID, core_emotion: 'calm' });
  storage.setItem('unrelated', 'keep');
  removeGuestKeys(storage, snap.keys);
  const left = snapshotGuestData(storage);
  assert.deepEqual(left.entries.map(e => e.id), [uuid(2)]);
  assert.equal(storage.getItem('unrelated'), 'keep');
});

test('a full storage reports a message, not an exception', async () => {
  const storage = createMemoryStorage();
  const full = { ...storage, length: 0, key: () => null, getItem: () => null, setItem() { throw new DOMException('full', 'QuotaExceededError'); }, removeItem() {} };
  const client = createLocalRoomClient(full);
  const { error } = await client.from('emotion_logs').insert({ id: uuid(1), user_id: GUEST_USER_ID, core_emotion: 'joy' });
  assert.ok(error);
});
