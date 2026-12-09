/**
 * Moves what a guest kept on this device into the account they just signed in to.
 *
 * Nothing here deletes. It copies with idempotent writes (a repeated run, or a second device
 * doing the same, adds nothing twice), reads every moved row back from the account, and only
 * then reports success. The caller clears the local copy after that report, and only the keys
 * the snapshot was read from. Any failure leaves the device untouched.
 *
 * Writes use the signed-in person's own permissions (row-level security), so a guest can only
 * ever add rows to their own account. Pure apart from the injected clients, so `node --test`
 * covers it.
 */
import type { RoomClient } from './local-room/room-client';
import type { GuestSnapshot, KeyValueStorage, Row } from './local-room/guest-store';

export type MoveStep = 'diary' | 'days' | 'ideas' | 'reminders' | 'jar' | 'fridge';

export interface MoveCounts {
  diary: number;
  periodDays: number;
  ideas: number;
  reminders: number;
  /** Dishes added to the account menu (dishes it already had by name are not counted). */
  menuAdded: number;
  fridgeChoices: number;
  jarName: boolean;
}

export type MoveResult = { ok: true; counts: MoveCounts } | { ok: false; step: MoveStep; error: string };

const CHUNK = 100;
const CHOICE_CHUNK = 200;

function chunks<T>(items: readonly T[], size = CHUNK): T[][] {
  const parts: T[][] = [];
  for (let i = 0; i < items.length; i += size) parts.push(items.slice(i, i + size));
  return parts;
}

function fail(error: { message?: string } | null | undefined, what: string) {
  if (error) throw new Error(`${what}: ${error.message ?? 'lỗi'}`);
}

/** Values that did not arrive in the account. */
async function missing(db: RoomClient, table: string, column: string, userId: string, values: readonly string[]) {
  const found = new Set<string>();
  for (const part of chunks(values)) {
    const { data, error } = await db.from(table).select(column).eq('user_id', userId).in(column, part);
    fail(error, `đọc lại ${table}`);
    for (const row of (data ?? []) as unknown as Row[]) found.add(String(row[column]));
  }
  return values.filter(value => !found.has(value));
}

async function copy(db: RoomClient, table: string, column: string, userId: string, rows: Row[], conflict: string) {
  for (const part of chunks(rows)) {
    const { error } = await db.from(table).upsert(part, { onConflict: conflict, ignoreDuplicates: true });
    fail(error, `ghi ${table}`);
  }
  const lost = await missing(db, table, column, userId, rows.map(row => String(row[column])));
  if (lost.length) throw new Error(`${table}: ${lost.length} dòng chưa thấy trong tài khoản sau khi chép`);
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');

export async function moveGuestData(
  db: RoomClient,
  userId: string,
  snapshot: GuestSnapshot,
  options: { onStep?: (step: MoveStep) => void } = {},
): Promise<MoveResult> {
  let step: MoveStep = 'diary';
  const go = (next: MoveStep) => { step = next; options.onStep?.(next); };
  const counts: MoveCounts = { diary: 0, periodDays: 0, ideas: 0, reminders: 0, menuAdded: 0, fridgeChoices: 0, jarName: false };
  try {
    go('diary');
    const entries = snapshot.entries.filter(row => typeof row.id === 'string' && text(row.core_emotion));
    await copy(db, 'emotion_logs', 'id', userId, entries.map(row => ({
      id: row.id, user_id: userId, created_at: row.created_at, core_emotion: text(row.core_emotion),
      secondary_emotion: text(row.secondary_emotion), tertiary_emotion: text(row.tertiary_emotion), notes: text(row.notes),
    })), 'id');
    counts.diary = entries.length;

    go('days');
    const days = snapshot.days.filter(row => typeof row.day === 'string');
    await copy(db, 'period_days', 'day', userId, days.map(row => ({ user_id: userId, day: row.day })), 'user_id,day');
    counts.periodDays = days.length;

    go('ideas');
    const ideas = snapshot.ideas.filter(row => typeof row.id === 'string');
    await copy(db, 'room_idea_slips', 'id', userId, ideas.map(row => ({ user_id: userId, id: row.id, jar: row.jar, idea: row.idea })), 'user_id,id');
    counts.ideas = ideas.length;

    go('reminders');
    const reminders = snapshot.reminders.filter(row => typeof row.id === 'string');
    await copy(db, 'room_reminders', 'id', userId, reminders.map(row => ({ user_id: userId, id: row.id, message: row.message, due_at: row.due_at })), 'user_id,id');
    counts.reminders = reminders.length;

    go('jar');
    const topic = snapshot.topic?.trim();
    if (topic) {
      // The account's own jar name wins: a name already there is never overwritten.
      const current = await db.from('room_jar_topics').select('topic').eq('user_id', userId).maybeSingle();
      fail(current.error, 'đọc tên hũ');
      if (!current.data) {
        const { error } = await db.from('room_jar_topics').upsert({ user_id: userId, topic: snapshot.topic }, { onConflict: 'user_id', ignoreDuplicates: true });
        fail(error, 'ghi tên hũ');
        const after = await db.from('room_jar_topics').select('topic').eq('user_id', userId).maybeSingle();
        fail(after.error, 'đọc lại tên hũ');
        if (!after.data) throw new Error('tên hũ chưa thấy trong tài khoản');
        counts.jarName = true;
      }
    }

    go('fridge');
    const menu = (snapshot.menu ?? []).filter(meal => typeof meal.id === 'string' && typeof meal.name === 'string');
    const choices = snapshot.choices.filter(row => typeof row.id === 'string' && typeof row.meal_id === 'string' && text(row.meal_name));
    if (menu.length || choices.length) {
      const idMap = new Map<string, string>();
      const header = await db.from('room_meal_lists').select('user_id').eq('user_id', userId).maybeSingle();
      fail(header.error, 'đọc thực đơn');
      const hadList = !!header.data;
      if (!hadList) {
        const { error } = await db.from('room_meal_lists').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
        fail(error, 'mở thực đơn');
      }
      const existing = await db.from('room_meals').select('id, name').eq('user_id', userId);
      fail(existing.error, 'đọc thực đơn');
      const byName = new Map(((existing.data ?? []) as unknown as Array<{ id: string; name: string }>).map(meal => [meal.name.toLowerCase(), meal.id]));
      const fresh: Row[] = [];
      for (const meal of menu) {
        const same = byName.get(meal.name.toLowerCase());
        if (same) idMap.set(meal.id, same);
        else { idMap.set(meal.id, meal.id); fresh.push({ user_id: userId, id: meal.id, name: meal.name }); byName.set(meal.name.toLowerCase(), meal.id); }
      }
      await copy(db, 'room_meals', 'id', userId, fresh, 'user_id,id');
      counts.menuAdded = fresh.length;

      const receipts = choices.map(row => ({
        id: row.id, meal_id: idMap.get(row.meal_id as string) ?? row.meal_id, meal_name: row.meal_name, chosen_at: row.chosen_at,
      }));
      for (const part of chunks(receipts, CHOICE_CHUNK)) {
        const { error } = await db.rpc('import_room_meal_choices', { items: part });
        fail(error, 'chép lịch sử chốt món');
      }
      const lost = await missing(db, 'room_meal_choices', 'id', userId, receipts.map(row => String(row.id)));
      if (lost.length) throw new Error(`room_meal_choices: ${lost.length} dòng chưa thấy trong tài khoản sau khi chép`);
      counts.fridgeChoices = receipts.length;
    }
    return { ok: true, counts };
  } catch (cause) {
    return { ok: false, step, error: cause instanceof Error ? cause.message : String(cause) };
  }
}

// ----------------------------------------------------------------- when to offer

export const MOVE_DECLINED_PREFIX = 'daisy:guest-move-declined:';

export function moveDeclined(storage: KeyValueStorage, userId: string) {
  try { return storage.getItem(MOVE_DECLINED_PREFIX + userId) === '1'; } catch { return false; }
}

export function declineMove(storage: KeyValueStorage, userId: string) {
  try { storage.setItem(MOVE_DECLINED_PREFIX + userId, '1'); } catch { /* The offer may come back next visit. */ }
}

export function forgetDecline(storage: KeyValueStorage, userId: string) {
  try { storage.removeItem(MOVE_DECLINED_PREFIX + userId); } catch { /* Nothing to forget. */ }
}
