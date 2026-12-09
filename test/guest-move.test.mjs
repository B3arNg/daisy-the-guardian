import assert from 'node:assert/strict';
import test from 'node:test';
import { GUEST_USER_ID, createLocalRoomClient, createMemoryStorage, hasGuestData, removeGuestKeys, snapshotGuestData } from '../src/lib/local-room/guest-store.ts';
import { declineMove, forgetDecline, moveDeclined, moveGuestData } from '../src/lib/guest-move.ts';

const ACCOUNT = '11111111-1111-4111-8111-111111111111';
const STARTERS = ['Phở', 'Bún chả', 'Cơm tấm'];
const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NOW = () => new Date('2026-12-09T03:00:00.000Z');

function world() {
  const guestStorage = createMemoryStorage();
  const guest = createLocalRoomClient(guestStorage, { now: NOW });
  const accountStorage = createMemoryStorage();
  const account = createLocalRoomClient(accountStorage, { now: NOW, ownerId: ACCOUNT });
  return { guestStorage, guest, accountStorage, account };
}

async function fillGuest(guest) {
  await guest.rpc('open_room_meal_list', { starter_names: STARTERS });
  await guest.from('emotion_logs').insert({ id: uuid(1), user_id: GUEST_USER_ID, core_emotion: 'joy', secondary_emotion: 'a', tertiary_emotion: 'b', notes: 'xin chào' });
  await guest.from('period_days').insert({ user_id: GUEST_USER_ID, day: '2026-12-01' });
  await guest.from('room_idea_slips').insert({ id: uuid(2), user_id: GUEST_USER_ID, jar: 'jar-go', idea: 'Đà Lạt' });
  await guest.from('room_reminders').insert({ id: uuid(3), user_id: GUEST_USER_ID, message: 'Uống nước', due_at: '2026-12-10T01:00:00.000Z' });
  await guest.from('room_jar_topics').upsert({ user_id: GUEST_USER_ID, topic: 'Bí mật' });
  await guest.from('room_meals').insert({ id: uuid(9), user_id: GUEST_USER_ID, name: 'Bánh mì' });
  const { data } = await guest.from('room_meals').select('id,name').eq('user_id', GUEST_USER_ID);
  const pho = data.find(m => m.name === 'Phở');
  await guest.from('room_meal_choices').insert({ id: uuid(7), user_id: GUEST_USER_ID, meal_id: pho.id, meal_name: 'Phở' });
  return pho;
}

test('everything a guest kept arrives in the account, with its own dates', async () => {
  const { guestStorage, guest, account } = world();
  await fillGuest(guest);
  const snap = snapshotGuestData(guestStorage);
  const result = await moveGuestData(account, ACCOUNT, snap);
  assert.deepEqual(result, { ok: true, counts: { diary: 1, periodDays: 1, ideas: 1, reminders: 1, menuAdded: STARTERS.length + 1, fridgeChoices: 1, jarName: true } });
  const logs = await account.from('emotion_logs').select('*').eq('user_id', ACCOUNT);
  assert.equal(logs.data[0].notes, 'xin chào');
  assert.equal(logs.data[0].created_at, '2026-12-09T03:00:00.000Z');
  const choices = await account.from('room_meal_choices').select('id,meal_name,chosen_at').eq('user_id', ACCOUNT);
  assert.deepEqual(choices.data.map(c => [c.id, c.meal_name]), [[uuid(7), 'Phở']]);
  assert.equal((await account.from('room_meals').select('id,name').eq('user_id', ACCOUNT)).data.length, 4);
});

test('running the move twice adds nothing twice', async () => {
  const { guestStorage, guest, account } = world();
  await fillGuest(guest);
  const snap = snapshotGuestData(guestStorage);
  assert.equal((await moveGuestData(account, ACCOUNT, snap)).ok, true);
  const second = await moveGuestData(account, ACCOUNT, snap);
  assert.equal(second.ok, true);
  assert.equal((await account.from('emotion_logs').select('id').eq('user_id', ACCOUNT)).data.length, 1);
  assert.equal((await account.from('room_meals').select('id').eq('user_id', ACCOUNT)).data.length, 4);
  assert.equal((await account.from('room_meal_choices').select('id').eq('user_id', ACCOUNT)).data.length, 1);
});

test('an account that already has dishes keeps them; guest dishes merge by name and choices follow the account dish', async () => {
  const { guestStorage, guest, account } = world();
  const pho = await fillGuest(guest);
  await account.rpc('open_room_meal_list', { starter_names: STARTERS });
  const before = (await account.from('room_meals').select('id,name').eq('user_id', ACCOUNT)).data;
  const accountPho = before.find(m => m.name === 'Phở');
  const result = await moveGuestData(account, ACCOUNT, snapshotGuestData(guestStorage));
  assert.equal(result.ok, true);
  assert.equal(result.counts.menuAdded, 1);
  const after = (await account.from('room_meals').select('id,name').eq('user_id', ACCOUNT)).data;
  assert.equal(after.length, STARTERS.length + 1);
  const choice = (await account.from('room_meal_choices').select('meal_id').eq('user_id', ACCOUNT)).data[0];
  assert.equal(choice.meal_id, accountPho.id);
  assert.notEqual(choice.meal_id, pho.id);
});

test('the account jar name is never overwritten', async () => {
  const { guestStorage, guest, account } = world();
  await fillGuest(guest);
  await account.from('room_jar_topics').upsert({ user_id: ACCOUNT, topic: 'Của tài khoản' });
  const result = await moveGuestData(account, ACCOUNT, snapshotGuestData(guestStorage));
  assert.equal(result.ok, true);
  assert.equal(result.counts.jarName, false);
  assert.equal((await account.from('room_jar_topics').select('topic').eq('user_id', ACCOUNT).maybeSingle()).data.topic, 'Của tài khoản');
});

test('a failed write reports the step and leaves the local copy for the caller to keep', async () => {
  const { guestStorage, guest, account } = world();
  await fillGuest(guest);
  const snap = snapshotGuestData(guestStorage);
  const broken = { ...account, from: table => table === 'room_reminders' ? { upsert: async () => ({ error: { message: 'mạng đứt' } }) } : account.from(table) };
  const result = await moveGuestData(broken, ACCOUNT, snap);
  assert.equal(result.ok, false);
  assert.equal(result.step, 'reminders');
  assert.equal(snapshotGuestData(guestStorage).entries.length, 1);
});

test('a row the account silently ignored fails the read-back instead of passing', async () => {
  const { guestStorage, guest, account } = world();
  await fillGuest(guest);
  const lossy = {
    ...account,
    from: table => table === 'emotion_logs'
      ? { upsert: async () => ({ error: null }), select: (...a) => account.from(table).select(...a) }
      : account.from(table),
  };
  const result = await moveGuestData(lossy, ACCOUNT, snapshotGuestData(guestStorage));
  assert.equal(result.ok, false);
  assert.equal(result.step, 'diary');
});

test('clearing only what the snapshot read keeps a page written during the move', async () => {
  const { guestStorage, guest, account } = world();
  await fillGuest(guest);
  const snap = snapshotGuestData(guestStorage);
  await moveGuestData(account, ACCOUNT, snap);
  await guest.from('emotion_logs').insert({ id: uuid(50), user_id: GUEST_USER_ID, core_emotion: 'calm' });
  removeGuestKeys(guestStorage, snap.keys);
  const left = snapshotGuestData(guestStorage);
  assert.deepEqual(left.entries.map(e => e.id), [uuid(50)]);
  assert.equal(hasGuestData(left, STARTERS), true);
});

test('declining is remembered per account and can be undone', () => {
  const storage = createMemoryStorage();
  assert.equal(moveDeclined(storage, ACCOUNT), false);
  declineMove(storage, ACCOUNT);
  assert.equal(moveDeclined(storage, ACCOUNT), true);
  assert.equal(moveDeclined(storage, 'other'), false);
  forgetDecline(storage, ACCOUNT);
  assert.equal(moveDeclined(storage, ACCOUNT), false);
});
