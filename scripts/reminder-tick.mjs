// Minute wake for the private app host. The wake carries no credential; the app authenticates to
// the database with its own server environment and derives due devices and destinations there.
const port = Number(process.argv[2]);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Supply the private app port');
async function tick() {
  try {
    const response = await fetch('http://127.0.0.1:' + port + '/api/reminders/wake', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) console.error('Reminder tick HTTP', response.status);
    await response.body?.cancel();
  } catch { console.error('Reminder tick unavailable'); }
  setTimeout(tick, 60000 - Date.now() % 60000);
}
await tick();
