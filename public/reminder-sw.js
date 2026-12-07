/* global self, caches, clients */
const storeName = 'daisy-reminder-device-v1';
const bindingPath = '/__daisy_reminder_device';
const destination = '/?panel=reminders';

async function receive() {
  const cache = await caches.open(storeName);
  const binding = await (await cache.match(bindingPath))?.json();
  if (!binding?.token) return;
  const receipt = async shown => {
    const res = await fetch('/api/reminders/receipt', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: binding.token, shown }), redirect: 'error', cache: 'no-store',
    });
    if (!res.ok) throw Error('Receipt unavailable');
    return res.json();
  };
  const ids = await receipt(null);
  if (!ids.length) return;
  // A display receipt can be lost after the user has already dismissed the notification.
  const seenKey = '/__daisy_reminder_seen/' + binding.token;
  const seen = await (await cache.match(seenKey))?.json() || [];
  const displayed = [];
  for (const id of ids) {
    if ((await (await cache.match(bindingPath))?.json())?.token !== binding.token) break;
    if (!seen.includes(id)) {
      await self.registration.showNotification('Đến giờ rồi!', {
        body: 'Mở phòng Daisy để xem lời nhắc.', icon: '/game/daisy-face.png', tag: 'daisy-reminder-' + id,
      });
      seen.push(id);
      await cache.put(seenKey, new Response(JSON.stringify(seen.slice(-128))));
    }
    displayed.push(id);
  }
  if (displayed.length) await receipt(displayed);
}
let pending = Promise.resolve();
self.addEventListener('push', event => {
  pending = pending.catch(() => {}).then(receive);
  event.waitUntil(pending);
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  // Notification data and URL parameters never choose the destination.
  const url = new URL(destination, self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find(client => client.url === url);
    if (open) return open.focus();
    return clients.openWindow(url);
  })());
});
