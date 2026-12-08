import { reminderStore } from './reminder-store.mjs';

async function receive(scope, store) {
  const binding = await store.get('binding');
  if (!binding?.token) return;
  const receipt = async shown => {
    const res = await scope.fetch('/api/reminders/receipt', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: binding.token, shown }), redirect: 'error', cache: 'no-store',
    });
    if (!res.ok) throw Error('Receipt unavailable');
    return res.json();
  };
  const ids = await receipt(null);
  if (!ids.length) return;
  // A display receipt can be lost after the user has already dismissed the notification.
  const seenKey = 'seen:' + binding.token;
  const seen = await store.get(seenKey) || [];
  const displayed = [];
  for (const id of ids) {
    if ((await store.get('binding'))?.token !== binding.token) break;
    if (!seen.includes(id)) {
      await scope.registration.showNotification('Đến giờ rồi!', {
        body: 'Mở phòng Daisy để xem lời nhắc.', icon: '/game/daisy-face.png', tag: 'daisy-reminder-' + id,
      });
      seen.push(id);
      await store.put(seenKey, seen.slice(-128));
    }
    displayed.push(id);
  }
  if (displayed.length) await receipt(displayed);
}
export function listenForReminders(scope, store) {
  let pending = Promise.resolve();
  scope.addEventListener('install', event => event.waitUntil(scope.skipWaiting()));
  scope.addEventListener('activate', event => event.waitUntil(scope.clients.claim()));
  scope.addEventListener('push', event => {
    pending = pending.catch(() => {}).then(() => receive(scope, store));
    event.waitUntil(pending);
  });
  scope.addEventListener('notificationclick', event => {
    event.notification.close();
    // Notification data and URL parameters never choose the destination.
    const url = new URL('/?panel=reminders', scope.location.origin).href;
    event.waitUntil((async () => {
      const windows = await scope.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find(client => client.url === url);
      if (open) return open.focus();
      return scope.clients.openWindow(url);
    })());
  });
}
if (typeof self !== 'undefined') listenForReminders(self, reminderStore);
