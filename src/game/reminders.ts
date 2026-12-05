export interface RoomReminder {
  id: string;
  message: string;
  due_at: string;
}

export const REMINDER_TEXT_LIMIT = 240;

const pad = (n: number) => String(n).padStart(2, '0');

export function localMinute(date: Date) {
  return String(date.getFullYear()).padStart(4, '0') + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    + 'T' + pad(date.getHours()) + ':' + pad(date.getMinutes());
}

export function reminderDraft(text: string, localTime: string, now: number):
  { message: string; due_at: string } | { field: 'message' | 'time'; error: string } {
  const message = text.trim();
  if (!message) return { field: 'message', error: 'Bạn muốn Daisy nhắc điều gì?' };
  if (message.length > REMINDER_TEXT_LIMIT) return { field: 'message', error: 'Viết lời nhắc trong 240 ký tự nhé.' };
  const date = new Date(localTime);
  // A local datetime has no UTC suffix. Round-trip to reject rolled dates and skipped DST minutes.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(localTime) || !date.getFullYear()
      || localMinute(date) !== localTime) {
    return { field: 'time', error: 'Chọn ngày và giờ có thật theo đồng hồ của máy nhé.' };
  }
  if (date.getTime() <= now) return { field: 'time', error: 'Giờ này đã qua. Bạn chọn một giờ sắp tới nhé.' };
  return { message, due_at: date.toISOString() };
}

export function byDeadline(a: RoomReminder, b: RoomReminder) {
  return Date.parse(a.due_at) - Date.parse(b.due_at) || a.id.localeCompare(b.id);
}
