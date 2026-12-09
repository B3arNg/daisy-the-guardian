/**
 * Guest storage: the room's database, kept in this browser.
 *
 * The room talks to its data through the Supabase query builder (`from(...).select().eq()...`,
 * `rpc(...)`). A guest gets the same builder with a different transport: instead of HTTP, its
 * `fetch` reads and writes browser storage. So every room feature runs the same query code and
 * sees the same results, errors and constraints in guest mode and with an account; there is no
 * second data path to keep in step.
 *
 * Pure apart from the injected storage and clock, and importing nothing from the app, so
 * `node --test` covers it. It must never import `utils/supabase`: guest mode makes no account
 * request at all.
 *
 * Constraint errors mirror the hosted schema (`supabase/migrations`): a repeated key is 23505,
 * a meal choice for a dish that is not on the menu is 42501, bad text is 400.
 */
import { PostgrestClient } from '@supabase/postgrest-js';

/** The one local owner. Rows keep this id as `user_id` so the same filters match them. */
export const GUEST_USER_ID = '00000000-0000-4000-8000-000000000000';
export const GUEST_PREFIX = 'daisy:guest:v1:';
/** Where the local client's requests are "sent". Nothing listens there. */
const ORIGIN = 'http://guest.local';

export interface KeyValueStorage {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    key: index => [...map.keys()][index] ?? null,
    getItem: key => map.get(key) ?? null,
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: key => { map.delete(key); },
  };
}

/** Browser storage when it works, otherwise memory for this visit (private windows, blocked storage). */
export function openGuestStorage(): { storage: KeyValueStorage; persistent: boolean } {
  try {
    const probe = GUEST_PREFIX + 'probe';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return { storage: window.localStorage, persistent: true };
  } catch {
    return { storage: createMemoryStorage(), persistent: false };
  }
}

// ---------------------------------------------------------------- row layout

export type Row = Record<string, unknown>;
type Kind = 'entry' | 'idea' | 'reminder' | 'day' | 'meal-choice';
const MENU = GUEST_PREFIX + 'menu';
const TOPIC = GUEST_PREFIX + 'jar-topic';

function keysOf(storage: KeyValueStorage, kind: Kind) {
  const start = GUEST_PREFIX + kind + ':';
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(start)) keys.push(key);
  }
  return keys;
}

function readRows(storage: KeyValueStorage, kind: Kind): Row[] {
  const rows: Row[] = [];
  for (const key of keysOf(storage, kind)) {
    try { rows.push(JSON.parse(storage.getItem(key) ?? 'null') as Row); } catch { /* A damaged row is skipped, not fatal. */ }
  }
  return rows.filter(row => row && typeof row === 'object');
}

function readMenu(storage: KeyValueStorage): Array<{ id: string; name: string }> | null {
  const raw = storage.getItem(MENU);
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? value : null;
  } catch { return null; }
}

/** Everything a guest has saved, for moving into an account. Read-only. */
export interface GuestSnapshot {
  entries: Row[];
  choices: Row[];
  ideas: Row[];
  reminders: Row[];
  days: Row[];
  topic: string | null;
  menu: Array<{ id: string; name: string }> | null;
  /** Storage keys the snapshot was read from; only these are removed after a verified move. */
  keys: string[];
}

export function snapshotGuestData(storage: KeyValueStorage): GuestSnapshot {
  const kinds: Kind[] = ['entry', 'meal-choice', 'idea', 'reminder', 'day'];
  const keys = kinds.flatMap(kind => keysOf(storage, kind));
  if (storage.getItem(MENU) !== null) keys.push(MENU);
  if (storage.getItem(TOPIC) !== null) keys.push(TOPIC);
  return {
    entries: readRows(storage, 'entry'),
    choices: readRows(storage, 'meal-choice'),
    ideas: readRows(storage, 'idea'),
    reminders: readRows(storage, 'reminder'),
    days: readRows(storage, 'day'),
    topic: storage.getItem(TOPIC),
    menu: readMenu(storage),
    keys,
  };
}

/**
 * What the guest has made, as counts. A menu that is still the starter list and an empty jar
 * name do not count: they are defaults, not something the person did.
 */
export function guestDataCounts(snapshot: GuestSnapshot, starterNames: readonly string[]) {
  const starters = new Set(starterNames);
  const menuEdited = snapshot.menu !== null && !(snapshot.menu.length === starters.size && snapshot.menu.every(meal => starters.has(meal.name)));
  return {
    diary: snapshot.entries.length,
    fridgeChoices: snapshot.choices.length,
    ideas: snapshot.ideas.length,
    reminders: snapshot.reminders.length,
    periodDays: snapshot.days.length,
    menuEdited,
    jarName: !!snapshot.topic?.trim(),
  };
}

export function hasGuestData(snapshot: GuestSnapshot, starterNames: readonly string[]) {
  const c = guestDataCounts(snapshot, starterNames);
  return c.diary + c.fridgeChoices + c.ideas + c.reminders + c.periodDays > 0 || c.menuEdited || c.jarName;
}

/** Removes exactly the keys a snapshot read (anything written since stays). */
export function removeGuestKeys(storage: KeyValueStorage, keys: readonly string[]) {
  for (const key of keys) if (key.startsWith(GUEST_PREFIX)) storage.removeItem(key);
}

// ---------------------------------------------------------------- the transport

const json = (value: unknown, status = 200) => Response.json(value, { status });
const noContent = (status = 204) => new Response(null, { status });
const failure = (message: string, status: number, code?: string) => json({ message, code }, status);

function newId() {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

const RESERVED = new Set(['select', 'order', 'offset', 'limit', 'on_conflict']);

function matches(row: Row, params: URLSearchParams) {
  for (const [column, filter] of params) {
    if (RESERVED.has(column)) continue;
    const dot = filter.indexOf('.');
    const op = filter.slice(0, dot);
    const value = filter.slice(dot + 1);
    const actual = row[column] == null ? '' : String(row[column]);
    if (op === 'eq' && actual !== value) return false;
    if (op === 'gte' && !(actual >= value)) return false;
    if (op === 'lte' && !(actual <= value)) return false;
    if (op === 'in' && !value.replace(/^\(|\)$/g, '').split(',').includes(actual)) return false;
  }
  return true;
}

function sortRows(rows: Row[], order: string | null) {
  const orders = (order ?? '').split(',').filter(Boolean).map(part => {
    const [column, direction] = part.split('.');
    return { column, sign: direction === 'desc' ? -1 : 1 };
  });
  return rows.sort((a, b) => {
    for (const { column, sign } of orders) {
      const x = String(a[column] ?? ''), y = String(b[column] ?? '');
      if (x !== y) return x < y ? -sign : sign;
    }
    return 0;
  });
}

function pick(row: Row, select: string | null) {
  if (!select || select === '*') return row;
  const result: Row = {};
  for (const column of select.split(',').map(c => c.trim()).filter(Boolean)) result[column] = row[column];
  return result;
}

interface Call {
  method: string;
  table: string;
  params: URLSearchParams;
  accept: string;
  prefer: string;
  data: Row | null;
}

export interface LocalFetchOptions {
  now?: () => Date;
  /** The `user_id` this store answers for. A guest is `GUEST_USER_ID`; tests use another id to stand in for an account. */
  ownerId?: string;
}

/** Answers one PostgREST-style request from storage. Exported for tests. */
export function handleLocalRequest(storage: KeyValueStorage, call: Call, options: LocalFetchOptions = {}): Response {
  const now = options.now ?? (() => new Date());
  const ownerId = options.ownerId ?? GUEST_USER_ID;
  const { method, table, params, accept, prefer, data } = call;
  const select = params.get('select');
  const wantsObject = accept.includes('vnd.pgrst.object');
  const wantsBody = prefer.includes('return=representation');

  /** Rows as the caller asked: nothing, an array, or exactly one object. */
  const answer = (rows: Row[], status = 200): Response => {
    if (method !== 'GET' && !wantsBody) return noContent(method === 'POST' ? 201 : 204);
    const shaped = rows.map(row => pick(row, select));
    if (!wantsObject) return json(shaped, status);
    if (shaped.length !== 1) return failure('JSON object requested, multiple (or no) rows returned', 406, 'PGRST116');
    return json(shaped[0], status);
  };
  const page = (rows: Row[]) => {
    const from = Number(params.get('offset') ?? 0);
    const limit = Number(params.get('limit') ?? rows.length);
    return rows.slice(from, from + limit);
  };
  const owner = (value: unknown) => value === ownerId;
  const ownerFilter = params.get('user_id');
  if (data && 'user_id' in data && !owner(data.user_id)) return failure('Không phải dữ liệu của bạn.', 403, '42501');
  if (ownerFilter !== null && ownerFilter !== 'eq.' + ownerId) return json([]);

  const stored = (kind: Kind, id: unknown) => storage.getItem(`${GUEST_PREFIX}${kind}:${id}`);
  const put = (kind: Kind, id: unknown, row: Row) => storage.setItem(`${GUEST_PREFIX}${kind}:${id}`, JSON.stringify(row));
  const drop = (kind: Kind, id: unknown) => storage.removeItem(`${GUEST_PREFIX}${kind}:${id}`);
  const isId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f-]{8,64}$/i.test(value);
  const text = (value: unknown, max: number): value is string => typeof value === 'string' && /\S/.test(value) && Array.from(value).length <= max;
  const list = (kind: Kind, order: string) => answer(page(sortRows(readRows(storage, kind).filter(row => matches(row, params)), params.get('order') ?? order)));

  switch (table) {
    case 'emotion_logs': {
      if (method === 'GET') return list('entry', 'created_at.desc,id.desc');
      if (method === 'POST') {
        if (!data || !isId(data.id) || typeof data.core_emotion !== 'string') return failure('Trang nhật ký không hợp lệ.', 400);
        if (stored('entry', data.id)) {
          return prefer.includes('ignore-duplicates') ? noContent(201) : failure('Trang này đã được lưu.', 409, '23505');
        }
        // A moved page keeps its own date; a new page gets the time it was written.
        const created = typeof data.created_at === 'string' && Number.isFinite(Date.parse(data.created_at)) ? data.created_at : now().toISOString();
        const row = { ...data, created_at: created };
        put('entry', data.id, row);
        return answer([row], 201);
      }
      break;
    }
    case 'period_days': {
      if (method === 'GET') return list('day', 'day.asc');
      const day = method === 'POST' ? data?.day : params.get('day')?.slice(3);
      if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return failure('Ngày không hợp lệ.', 400);
      if (method === 'POST') { put('day', day, { user_id: ownerId, day }); return noContent(201); }
      if (method === 'DELETE') { drop('day', day); return noContent(); }
      break;
    }
    case 'room_reminders': {
      if (method === 'GET') return list('reminder', 'due_at.asc,id.asc');
      const id = method === 'POST' ? data?.id : params.get('id')?.slice(3);
      if (method === 'POST') {
        if (!isId(id) || !text(data?.message, 240) || !Number.isFinite(Date.parse(String(data?.due_at)))) {
          return failure('Lời nhắc hoặc giờ hẹn không hợp lệ.', 400);
        }
        if (stored('reminder', id) === null) put('reminder', id, data as Row);
        return noContent(201);
      }
      if (method === 'DELETE' && id) { drop('reminder', id); return noContent(); }
      break;
    }
    case 'room_idea_slips': {
      if (method === 'GET') return list('idea', 'id.asc');
      const id = method === 'POST' ? data?.id : params.get('id')?.slice(3);
      if (method === 'DELETE' && id) { drop('idea', id); return noContent(); }
      if (!isId(id) || !text(data?.idea, 160)) return failure('Mẩu giấy không hợp lệ.', 400);
      if (method === 'POST') {
        if (!['jar-go', 'jar-watch', 'jar-do'].includes(String(data?.jar))) return failure('Hũ không hợp lệ.', 400);
        if (stored('idea', id) === null) put('idea', id, data as Row);
        return noContent(201);
      }
      if (method === 'PATCH') {
        const current = stored('idea', id);
        if (current === null) return answer([]);
        const row = { ...JSON.parse(current), idea: data?.idea };
        put('idea', id, row);
        return answer([row]);
      }
      break;
    }
    case 'room_jar_topics': {
      if (method === 'GET') {
        const topic = storage.getItem(TOPIC);
        return answer(topic === null ? [] : [{ user_id: ownerId, topic }]);
      }
      if (method === 'POST') {
        const topic = data?.topic;
        if (typeof topic !== 'string' || Array.from(topic).length > 40 || (topic !== '' && !topic.trim())) return failure('Tên hũ không hợp lệ.', 400);
        if (storage.getItem(TOPIC) === null || !prefer.includes('ignore-duplicates')) storage.setItem(TOPIC, topic);
        return noContent(201);
      }
      break;
    }
    case 'room_meal_lists': {
      // The list header exists once the menu does; an account can open an empty list to receive moved dishes.
      if (method === 'GET') return answer(page(storage.getItem(MENU) === null ? [] : [{ user_id: ownerId }]));
      if (method === 'POST') { if (storage.getItem(MENU) === null) storage.setItem(MENU, '[]'); return noContent(201); }
      break;
    }
    case 'room_meals': {
      const meals = readMenu(storage) ?? [];
      const id = method === 'POST' ? data?.id : params.get('id')?.slice(3);
      if (method === 'GET') {
        return answer(page(sortRows(meals.map(meal => ({ user_id: ownerId, ...meal })).filter(row => matches(row, params)), params.get('order') ?? 'id.asc')));
      }
      if (method === 'DELETE') {
        storage.setItem(MENU, JSON.stringify(meals.filter(meal => meal.id !== id)));
        return noContent();
      }
      if (method === 'POST' || method === 'PATCH') {
        const name = data?.name;
        if (!isId(id) || typeof name !== 'string' || name !== name.trim() || !text(name, 80)) return failure('Tên món không hợp lệ.', 400);
        const index = meals.findIndex(meal => meal.id === id);
        if (method === 'POST' && index >= 0) return noContent(201);
        if (meals.some(meal => meal.id !== id && meal.name.toLowerCase() === name.toLowerCase())) {
          return failure('Món này đã có trong thực đơn.', 409, '23505');
        }
        if (method === 'PATCH' && index < 0) return answer([]);
        const meal = { id, name };
        if (index < 0) meals.push(meal); else meals[index] = meal;
        storage.setItem(MENU, JSON.stringify(meals));
        return method === 'PATCH' ? answer([{ user_id: ownerId, ...meal }]) : noContent(201);
      }
      break;
    }
    case 'room_meal_choices': {
      if (method === 'GET') return list('meal-choice', 'chosen_at.desc,id.desc');
      if (method === 'POST') {
        const meals = readMenu(storage) ?? [];
        if (!isId(data?.id)) return failure('Lượt chọn không hợp lệ.', 400);
        if (!meals.some(meal => meal.id === data?.meal_id && meal.name === data?.meal_name)) return failure('Món này đã thay đổi.', 403, '42501');
        if (stored('meal-choice', data.id)) return failure('Đã chốt món.', 409, '23505');
        put('meal-choice', data.id, { ...data, chosen_at: now().toISOString() });
        return noContent(201);
      }
      break;
    }
  }
  return failure('Thao tác này chưa có trong bộ nhớ của khách.', 400);
}

function handleRpc(storage: KeyValueStorage, name: string, args: Row | null, options: LocalFetchOptions = {}) {
  if (name === 'open_room_meal_list') {
    // Same contract as the database function: plant the starter dishes once, and only once.
    if (storage.getItem(MENU) === null) {
      const starters = Array.isArray(args?.starter_names) ? (args.starter_names as unknown[]).filter((n): n is string => typeof n === 'string') : [];
      storage.setItem(MENU, JSON.stringify(starters.map(dish => ({ id: newId(), name: dish }))));
    }
    return noContent();
  }
  if (name === 'import_room_meal_choices') {
    // Same contract as the database function: receipts keep their own time, a repeat adds nothing.
    const now = (options.now ?? (() => new Date()))();
    const items = Array.isArray(args?.items) ? (args.items as Row[]) : null;
    if (!items || items.length > 500) return failure('Danh sách chốt món không hợp lệ.', 400);
    let added = 0;
    for (const item of items) {
      const chosen = Date.parse(String(item.chosen_at));
      const valid = typeof item.id === 'string' && /^[0-9a-f-]{8,64}$/i.test(item.id) && typeof item.meal_id === 'string'
        && typeof item.meal_name === 'string' && item.meal_name !== '' && Array.from(item.meal_name).length <= 80
        && Number.isFinite(chosen) && chosen <= now.getTime() + 60_000;
      if (!valid) return failure('Một lượt chốt món không hợp lệ.', 400);
      const key = `${GUEST_PREFIX}meal-choice:${item.id}`;
      if (storage.getItem(key) === null) { storage.setItem(key, JSON.stringify({ user_id: options.ownerId ?? GUEST_USER_ID, ...item })); added++; }
    }
    return json(added);
  }
  return failure('Hàm này chưa có trong bộ nhớ của khách.', 400);
}

export function createGuestFetch(storage: KeyValueStorage, options: LocalFetchOptions = {}): typeof fetch {
  return async (input, init) => {
    init?.signal?.throwIfAborted();
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url);
    const method = (init?.method ?? 'GET').toUpperCase();
    const headers = new Headers(init?.headers);
    const data = typeof init?.body === 'string' && init.body ? JSON.parse(init.body) : null;
    const path = url.pathname.replace(/^\/+/, '');
    try {
      if (path.startsWith('rpc/')) return handleRpc(storage, path.slice(4), data, options);
      const call = { method, table: path, params: url.searchParams, accept: headers.get('accept') ?? '', prefer: headers.get('prefer') ?? '' };
      if (!Array.isArray(data)) return handleLocalRequest(storage, { ...call, data }, options);
      // A batch insert is applied row by row; the first refused row ends it, like the database's own error.
      const bodies: unknown[] = [];
      for (const item of data) {
        const response = handleLocalRequest(storage, { ...call, data: item }, options);
        if (!response.ok) return response;
        if (response.status !== 204 && response.status !== 201 || response.headers.get('content-type')) bodies.push(await response.json());
      }
      return bodies.length ? json(bodies.flat(), 201) : noContent(201);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      return failure('Chưa lưu được trên máy này. Bộ nhớ của trình duyệt đang đầy hoặc bị chặn.', 503);
    }
  };
}

// ---------------------------------------------------------------- the client

type Listener = () => void;
export interface LocalChannel {
  on(type: string, filter: unknown, callback: Listener): LocalChannel;
  subscribe(): LocalChannel;
  close(): void;
}

/** A query builder over guest storage, plus the small channel the diary uses to follow other tabs. */
export function createLocalRoomClient(storage: KeyValueStorage, options: LocalFetchOptions & { events?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> } = {}) {
  const db = new PostgrestClient(ORIGIN, { fetch: createGuestFetch(storage, options), retry: false });
  return {
    from: (table: string) => db.from(table),
    rpc: (name: string, args?: Record<string, unknown>) => db.rpc(name, args),
    channel(): LocalChannel {
      let callback: Listener | null = null;
      const listener = (event: Event) => {
        const key = (event as StorageEvent).key;
        if (callback && (key === null || key.startsWith(GUEST_PREFIX + 'entry:'))) callback();
      };
      const channel: LocalChannel = {
        on(_type, _filter, cb) { callback = cb; return channel; },
        subscribe() { options.events?.addEventListener('storage', listener); return channel; },
        close() { options.events?.removeEventListener('storage', listener); },
      };
      return channel;
    },
    removeChannel(channel: LocalChannel) { channel.close(); },
  };
}

export type LocalRoomClient = ReturnType<typeof createLocalRoomClient>;
