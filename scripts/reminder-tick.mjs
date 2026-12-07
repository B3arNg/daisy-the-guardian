// Run on the private app host with the server's env file. Never forward this credential off loopback.
const port = Number(process.argv[2]);
const secret = process.env.ROOM_PUSH_WORKER_SECRET;
if (!Number.isInteger(port) || port < 1 || port > 65535 || !secret || secret.length < 32) {
  throw Error('Supply the private app port and ROOM_PUSH_WORKER_SECRET');
}
async function tick() {
  try {
    const response = await fetch('http://127.0.0.1:' + port + '/api/reminders/dispatch', {
      method: 'POST', headers: { Authorization: 'Bearer ' + secret }, redirect: 'error', signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) console.error('Reminder tick HTTP', response.status);
    await response.body?.cancel();
  } catch { console.error('Reminder tick unavailable'); }
  setTimeout(tick, 60000 - Date.now() % 60000);
}
await tick();
