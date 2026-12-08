// Only the standalone loopback bundle imports this module. Use the same query builder as
// the room, with a browser-storage transport instead of HTTP, GoTrue or database credentials.
import { PostgrestClient } from '@supabase/postgrest-js';

const rooms = {
  '/thu':   { id: '00000000-0000-4000-8000-000000000001', name: 'Khách xem thử' },
  '/thu-a': { id: '00000000-0000-4000-8000-000000000002', name: 'Khách A' },
  '/thu-b': { id: '00000000-0000-4000-8000-000000000003', name: 'Khách B' },
};
const path = window.location.pathname;
export const sampleUser = rooms[path];
const prefix = 'daisy:room-demo:v1:' + sampleUser.id + ':';

function seedDiary(storage) {
  if (path === '/thu-b' || storage.getItem(prefix + 'seeded')) return;
  const stories = [
    ['Cheerful', 'Playful', 'Trang mẫu: Daisy tìm thấy một chiếc lá hình trái tim.'],
    ['Optimistic', 'Hopeful', 'Trang mẫu: Mầm đậu bên cửa sổ đã nhú lên.'],
  ];
  stories.forEach(([secondary_emotion, tertiary_emotion, notes], index) => {
    const id = '00000000-0000-4000-9000-00000000000' + (index + 1);
    const created = new Date();
    created.setDate(created.getDate() - index - 1);
    created.setHours(14, 0, 0, 0);
    storage.setItem(prefix + 'entry:' + id, JSON.stringify({
      id, user_id: sampleUser.id, created_at: created.toISOString(),
      core_emotion: 'Joy', secondary_emotion, tertiary_emotion, notes,
    }));
  });
  storage.setItem(prefix + 'seeded', '1');
}

function rows(storage, kind) {
  const start = prefix + kind + ':';
  const result = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(start)) result.push(JSON.parse(storage.getItem(key)));
  }
  return result;
}

const json = (value, status = 200) => Response.json(value, { status });
const empty = () => new Response(null, { status: 204 });
const error = (message, status, code) => json({ message, code }, status);

async function readOrWrite(input, { method, headers, body, signal }) {
  signal?.throwIfAborted();
  const { pathname, searchParams: params } = new URL(input);
  const data = body ? JSON.parse(body) : null;
  const owner = method === 'POST' ? data?.user_id : params.get('user_id')?.slice(3);
  try {
    const storage = window.localStorage;
    if (method === 'POST' && pathname === '/sample/rpc/open_room_meal_list') {
      if (storage.getItem(prefix + 'menu') === null) {
        const meals = data.starter_names.map((name, index) => ({
          id: '00000000-0000-4000-8000-' + String(index + 1).padStart(12, '0'), name,
        }));
        storage.setItem(prefix + 'menu', JSON.stringify(meals));
      }
      return empty();
    }
    if (owner !== sampleUser.id) return error('Phòng thử không tồn tại.', 403);
    if (pathname === '/sample/room_meals' || pathname === '/sample/room_meal_choices') {
      const meals = JSON.parse(storage.getItem(prefix + 'menu') ?? '[]');
      const id = data?.id ?? params.get('id')?.slice(3);
      const from = Number(params.get('offset') ?? 0);
      const limit = Number(params.get('limit') ?? 100);
      if (pathname === '/sample/room_meal_choices') {
        if (method === 'GET') {
          const choices = rows(storage, 'meal-choice').filter(row => !id || row.id === id)
            .sort((a, b) => b.chosen_at.localeCompare(a.chosen_at) || b.id.localeCompare(a.id));
          return json(choices.slice(from, from + limit));
        }
        if (method === 'POST') {
          const key = prefix + 'meal-choice:' + id;
          if (!meals.some(meal => meal.id === data.meal_id && meal.name === data.meal_name)) {
            return error('Món này đã thay đổi.', 403, '42501');
          }
          if (storage.getItem(key)) return error('Đã chốt món.', 409, '23505');
          storage.setItem(key, JSON.stringify({ ...data, chosen_at: new Date().toISOString() }));
          return empty();
        }
      } else {
        const index = meals.findIndex(meal => meal.id === id);
        if (method === 'GET') return json(meals.sort((a, b) => a.id.localeCompare(b.id)).slice(from, from + limit));
        if (method === 'POST' && index >= 0) return empty();
        if (method === 'POST' || method === 'PATCH') {
          if (!data.name?.trim() || Array.from(data.name).length > 80) return error('Tên món không hợp lệ.', 400);
          if (meals.some(meal => meal.id !== id && meal.name.toLowerCase() === data.name.toLowerCase())) {
            return error('Món này đã có trong thực đơn.', 409, '23505');
          }
          if (method === 'PATCH' && index < 0) return error('Món này đã được xóa.', 406, 'PGRST116');
          const meal = { id, name: data.name };
          if (index < 0) meals.push(meal);
          else meals[index] = meal;
          storage.setItem(prefix + 'menu', JSON.stringify(meals));
          return method === 'PATCH' ? json(meal) : empty();
        }
        if (method === 'DELETE') {
          storage.setItem(prefix + 'menu', JSON.stringify(meals.filter(meal => meal.id !== id)));
          return empty();
        }
      }
    }
    if (pathname === '/sample/room_jar_topics') {
      const key = prefix + 'jar-topic';
      if (method === 'GET') {
        const topic = storage.getItem(key);
        return json(topic === null ? [] : [{ topic }]);
      }
      if (method === 'POST' && typeof data.topic === 'string' && Array.from(data.topic).length <= 40
        && (data.topic === '' || data.topic.trim())) {
        storage.setItem(key, data.topic);
        return empty();
      }
      return error('Tên hũ không hợp lệ.', 400);
    }
    if (pathname === '/sample/room_idea_slips') {
      const id = method === 'POST' ? data.id : params.get('id')?.slice(3);
      const key = prefix + 'idea:' + id;
      if (method === 'GET') {
        const start = Number(params.get('offset') ?? 0);
        const count = Number(params.get('limit') ?? 200);
        const slips = rows(storage, 'idea').sort((a, b) => a.id.localeCompare(b.id));
        return json(slips.slice(start, start + count));
      }
      if (method === 'DELETE' && id) {
        storage.removeItem(key);
        return empty();
      }
      if (!id || typeof data?.idea !== 'string' || !data.idea.trim() || Array.from(data.idea).length > 160) {
        return error('Mẩu giấy không hợp lệ.', 400);
      }
      if (method === 'POST' && ['jar-go', 'jar-watch', 'jar-do'].includes(data.jar)) {
        if (storage.getItem(key) === null) storage.setItem(key, JSON.stringify(data));
        return empty();
      }
      if (method === 'PATCH') {
        const stored = storage.getItem(key);
        if (stored === null) return error('Mẩu giấy này đã được lấy ra.', 404);
        const row = { ...JSON.parse(stored), idea: data.idea };
        storage.setItem(key, JSON.stringify(row));
        return json(row);
      }
    }
    if (pathname === '/sample/room_reminders') {
      const id = data?.id ?? params.get('id')?.slice(3);
      const key = prefix + 'reminder:' + id;
      if (method === 'POST') {
        if (!id || !data.message?.trim() || data.message.length > 240 || !Number.isFinite(Date.parse(data.due_at))) {
          return error('Lời nhắc hoặc giờ hẹn không hợp lệ.', 400);
        }
        if (storage.getItem(key) === null) storage.setItem(key, JSON.stringify(data));
        return empty();
      }
      if (method === 'DELETE' && id) {
        storage.removeItem(key);
        return empty();
      }
      if (method === 'GET') {
        if (id) {
          const stored = storage.getItem(key);
          return json(stored === null ? [] : [JSON.parse(stored)]);
        }
        const start = Number(params.get('offset') ?? 0);
        const count = Number(params.get('limit') ?? 200);
        const agenda = rows(storage, 'reminder').sort((a, b) =>
          Date.parse(a.due_at) - Date.parse(b.due_at) || a.id.localeCompare(b.id));
        return json(agenda.slice(start, start + count));
      }
    }
    if (pathname === '/sample/emotion_logs') {
      seedDiary(storage);
      if (method === 'POST') {
        const key = prefix + 'entry:' + data.id;
        if (storage.getItem(key)) return error('Trang này đã được lưu.', 409, '23505');
        const entry = { ...data, created_at: new Date().toISOString() };
        storage.setItem(key, JSON.stringify(entry));
        return json(entry, 201);
      }
      if (method === 'GET') {
        if (new Headers(headers).get('accept')?.includes('vnd.pgrst.object')) {
          const entry = storage.getItem(prefix + 'entry:' + params.get('id')?.slice(3));
          return entry ? json(JSON.parse(entry)) : error('Không tìm thấy trang này.', 404);
        }
        const start = Number(params.get('offset') ?? 0);
        const count = Number(params.get('limit') ?? 500);
        const entries = rows(storage, 'entry').sort((a, b) =>
          b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
        return json(entries.slice(start, start + count));
      }
    }
    if (pathname === '/sample/period_days') {
      if (method === 'GET') {
        const bounds = params.getAll('day');
        const from = bounds.find(filter => filter.startsWith('gte.'))?.slice(4);
        const to = bounds.find(filter => filter.startsWith('lte.'))?.slice(4);
        return json(rows(storage, 'day').filter(({ day }) => day >= from && day <= to));
      }
      const day = method === 'POST' ? data.day : params.get('day')?.slice(3);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return error('Ngày không hợp lệ.', 400);
      if (method === 'POST') {
        storage.setItem(prefix + 'day:' + day, JSON.stringify({ day }));
        return empty();
      }
      if (method === 'DELETE') {
        storage.removeItem(prefix + 'day:' + day);
        return empty();
      }
    }
    return error('Thao tác này chưa có trong phòng thử.', 400);
  } catch {
    return error('Chưa mở được bộ nhớ của trình duyệt.', 503);
  }
}

const db = new PostgrestClient(window.location.origin + '/sample', { fetch: readOrWrite, retry: false });

export const supabase = {
  from: table => db.from(table),
  rpc: (name, args) => db.rpc(name, args),
  channel() {
    let listener;
    return {
      on(_event, _filter, callback) {
        listener = event => { if (event.key?.startsWith(prefix + 'entry:') || event.key === null) callback(); };
        return this;
      },
      subscribe() { window.addEventListener('storage', listener); return this; },
      close() { window.removeEventListener('storage', listener); },
    };
  },
  removeChannel(channel) { channel.close(); },
  auth: { signOut() { window.location.assign('/ngoai?phong=' + path.slice(1)); } },
};
