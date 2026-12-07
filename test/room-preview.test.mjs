import test from 'node:test';
import assert from 'node:assert/strict';

// A fresh module represents a new visit. The browser acceptance also covers actual storage.
test('the sample room works without HTTP and keeps Diary and calendar changes on reload', async () => {
  const saved = new Map();
  const storage = {
    get length() { return saved.size; },
    key: index => [...saved.keys()][index] ?? null,
    getItem: key => saved.get(key) ?? null,
    setItem: (key, value) => saved.set(key, value),
    removeItem: key => saved.delete(key),
  };
  let visit = 0;
  async function open(pathname) {
    globalThis.window = { location: { origin: 'http://127.0.0.1:3104', pathname }, localStorage: storage };
    return import('../scripts/room-preview/store.mjs?visit=' + ++visit);
  }
  const day = '2040-02-29';
  const month = (db, id) => db.from('period_days').select('day').eq('user_id', id)
    .gte('day', '2040-02-01').lte('day', day);
  const history = (db, id) => db.from('emotion_logs').select('*').eq('user_id', id)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).range(0, 499);
  const reminders = (db, id) => db.from('room_reminders').select('id, message, due_at').eq('user_id', id)
    .order('due_at').order('id').range(0, 199);
  try {
    const { supabase: db, sampleUser: { id } } = await open('/thu');
    assert.equal((await history(db, id)).data.length, 2);
    assert.deepEqual((await month(db, id)).data, []);
    const page = { id: 'fictional-page', user_id: id, core_emotion: 'Joy', secondary_emotion: 'Cheerful',
      tertiary_emotion: 'Playful', notes: 'Trang kiểm thử' };
    assert.equal((await db.from('emotion_logs').insert(page).select('*').single()).data.notes, page.notes);
    assert.equal((await db.from('emotion_logs').insert(page).select('*').single()).error.code, '23505');
    assert.equal((await db.from('emotion_logs').select('*').eq('user_id', id).eq('id', page.id).single()).data.id, page.id);
    assert.equal((await db.from('period_days').upsert({ user_id: id, day })).error, null);
    const reminder = { user_id: id, id: 'test-reminder', message: 'Tắt bếp', due_at: '2040-02-29T04:00:00.000Z' };
    const write = () => db.from('room_reminders').upsert(reminder, { onConflict: 'user_id,id', ignoreDuplicates: true });
    assert.equal((await write()).error, null);
    assert.equal((await write()).error, null);
    const { supabase: again } = await open('/thu');
    assert.equal((await history(again, id)).data[0].notes, page.notes);
    assert.deepEqual((await month(again, id)).data, [{ day }]);
    assert.deepEqual((await reminders(again, id)).data, [reminder]);
    const { supabase: other, sampleUser } = await open('/thu-b');
    assert.deepEqual((await history(other, sampleUser.id)).data, []);
    assert.deepEqual((await month(other, sampleUser.id)).data, []);
    assert.equal((await month(other, id)).status, 403);
    assert.deepEqual((await reminders(other, sampleUser.id)).data, []);
    assert.equal((await reminders(other, id)).status, 403);
    assert.equal((await other.from('room_reminders').delete().eq('user_id', id).eq('id', reminder.id)).status, 403);
    const { supabase: back } = await open('/thu');
    assert.equal((await back.from('period_days').delete().eq('user_id', id).eq('day', day)).error, null);
    assert.equal((await back.from('room_reminders').delete().eq('user_id', id).eq('id', reminder.id)).error, null);
    const { supabase: last } = await open('/thu');
    assert.deepEqual((await month(last, id)).data, []);
    assert.equal((await history(last, id)).data.length, 3);
    assert.deepEqual((await reminders(last, id)).data, []);
  } finally {
    delete globalThis.window;
  }
});
