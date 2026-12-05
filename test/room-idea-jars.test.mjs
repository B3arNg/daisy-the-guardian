import test from 'node:test';
import assert from 'node:assert/strict';
import { drawIdea, JarShake } from '../src/game/ideaJars.ts';

const row = (id, jar, idea) => ({ id, jar, idea });
const one = row('one', 'jar-go', 'Dạo Hồ Tây');
const two = row('two', 'jar-go', 'Đi  xem hoa <sáng>');
const twin = row('three', 'jar-go', 'Dạo Hồ Tây'.normalize('NFD'));
const film = row('four', 'jar-watch', 'Xem phim ở rạp');

test('draws from one jar, keeps its slips, and excludes equivalent writing when another idea exists', () => {
  const all = Object.freeze([one, two, twin, film]);
  assert.equal(drawIdea(all, 'jar-do', undefined), undefined);
  assert.deepEqual(drawIdea(all, 'jar-watch', film), film);
  assert.deepEqual(drawIdea(all, 'jar-go', undefined, () => 0), one);
  assert.deepEqual(drawIdea(all, 'jar-go', undefined, () => .99), twin);
  assert.deepEqual(drawIdea(all, 'jar-go', one, () => .99), two);
  assert.deepEqual(drawIdea([one, twin], 'jar-go', one, () => .99), twin);
  assert.equal(two.idea, 'Đi  xem hoa <sáng>');
});

test('a jar accepts one reversal either way and distinguishes a tap, a one-way stroke and a vertical drag', () => {
  for (const sign of [-1, 1]) {
    const grip = new JarShake();
    grip.move(4 * sign, 1); grip.move(-2 * sign, -1);
    assert.equal(grip.turned, false);
    grip.move(12 * sign, 1); grip.move(24 * sign, 1); grip.move(18 * sign, 2);
    assert.equal(grip.turned, false);
    grip.move(9 * sign, 2);
    assert.equal(grip.turned, true);
    grip.move(27 * sign, 1);
    assert.equal(grip.turned, true);
  }
  const vertical = new JarShake();
  vertical.move(2, 15); vertical.move(22, 28); vertical.move(1, 30);
  assert.equal(vertical.turned, false);
});

test('fictional slips survive reload, idempotent retries and edits, and stay inside one profile', async () => {
  const saved = new Map();
  let failAfterWrite = true;
  const storage = {
    get length() { return saved.size; },
    key: i => [...saved.keys()][i] ?? null,
    getItem: k => saved.get(k) ?? null,
    setItem(k, v) {
      saved.set(k, v);
      if (failAfterWrite) { failAfterWrite = false; throw new Error('Response lost'); }
    },
    removeItem: k => saved.delete(k),
  };
  let visit = 0;
  async function open(pathname) {
    globalThis.window = { location: { origin: 'http://127.0.0.1:3127', pathname }, localStorage: storage };
    return import('../scripts/room-preview/store.mjs?jars=' + ++visit);
  }
  const table = db => db.from('room_idea_slips');
  const read = (db, owner, offset = 0) => table(db).select('id, jar, idea').eq('user_id', owner).order('id').range(offset, offset + 199);
  const add = (db, owner, slip) => table(db).upsert({ user_id: owner, ...slip }, { onConflict: 'user_id,id', ignoreDuplicates: true });
  const edit = (db, owner, idea) => table(db).update({ idea }).eq('user_id', owner).eq('id', one.id).select('id, jar, idea').single();
  try {
    const a = await open('/thu-a'), b = await open('/thu-b');
    const id = a.sampleUser.id, other = b.sampleUser.id;
    assert.equal((await add(a.supabase, id, one)).status, 503);
    assert.equal((await add(a.supabase, id, one)).error, null);
    assert.equal((await add(a.supabase, id, film)).error, null);
    assert.equal((await add(a.supabase, id, { ...two, idea: '   ' })).status, 400);
    assert.equal((await add(a.supabase, id, { ...two, jar: 'bad' })).status, 400);
    assert.equal((await add(a.supabase, id, { ...two, idea: 'm'.repeat(161) })).status, 400);
    assert.equal((await edit(a.supabase, id, two.idea)).data.idea, two.idea);
    assert.deepEqual((await read(b.supabase, other)).data, []);
    assert.equal((await read(b.supabase, id)).status, 403);
    assert.equal((await add(b.supabase, id, two)).status, 403);
    assert.equal((await edit(b.supabase, id, 'Khác')).status, 403);
    assert.equal((await table(b.supabase).delete().eq('user_id', id).eq('id', one.id)).status, 403);
    const back = (await open('/thu-a')).supabase;
    assert.deepEqual((await read(back, id)).data.map(x => x.idea).sort(), [two.idea, film.idea].sort());
    assert.deepEqual((await read(back, id, 200)).data, []);
    for (const slip of [one, film]) assert.equal((await table(back).delete().eq('user_id', id).eq('id', slip.id)).error, null);
    assert.equal(saved.size, 0);
  } finally { delete globalThis.window; }
});
