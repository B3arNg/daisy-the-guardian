import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { listenForReminders } from '../public/reminder-sw.js';
import { coalesce, deliverDue, isPushDestination, pushSigner, sendWake } from '../src/lib/reminder-push-server.ts';
import { clearReminderReturn, opensReminders, rememberOAuthDestination } from '../src/lib/reminder-destination.ts';

test('a sign-in return to the root retains only a fixed reminder destination for this tab', () => {
  const items = new Map();
  globalThis.window = { location: { search: '?panel=reminders' } };
  globalThis.sessionStorage = { getItem: key => items.get(key), setItem: (key, value) => items.set(key, value),
    removeItem: key => items.delete(key) };
  try {
    rememberOAuthDestination(); window.location.search = ''; assert.equal(opensReminders(), true);
    clearReminderReturn(); assert.equal(opensReminders(), false);
    window.location.search = '?panel=https://example.org'; rememberOAuthDestination(); assert.equal(opensReminders(), false);
  } finally { delete globalThis.window; delete globalThis.sessionStorage; }
});

const fixtureUrl = 'https://fcm.googleapis.com/fcm/send/fictional-token';
const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = pair.privateKey.export({ format: 'jwk' });
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');

test('provider destination and VAPID audience/signature are bound to the request', async () => {
  const signer = pushSigner(JSON.stringify(jwk), pub, 'mailto:fixture@example.invalid');
  const [header, claims, signature] = signer(fixtureUrl).split(',')[0].slice(8).split('.');
  const payload = JSON.parse(Buffer.from(claims, 'base64url'));
  assert.equal(payload.aud, new URL(fixtureUrl).origin);
  assert.equal(payload.sub, 'mailto:fixture@example.invalid');
  assert.ok(payload.exp * 1000 > Date.now() && payload.exp * 1000 <= Date.now() + 3600000);
  assert.ok(verify('sha256', Buffer.from(header + '.' + claims), { key: pair.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
  assert.throws(() => pushSigner(JSON.stringify(jwk), '', 'mailto:fixture@example.invalid'));
  for (const url of ['http://127.0.0.1/push', 'https://example.org/push', 'https://fcm.googleapis.com:8443/fcm/send/test',
    'https://fcm.googleapis.com@example.org/fcm/send/test', 'https://fcm.googleapis.com/other']) {
    assert.equal(isPushDestination(url), false);
    assert.deepEqual(await sendWake(url, signer, () => { throw Error('Unexpected transport'); }), { code: 410, retry: 0 });
  }
  let sent;
  const result = await sendWake(fixtureUrl, signer, (_url, config) => {
    sent = config; return new Response(null, { status: 429, headers: { 'retry-after': '61' } });
  });
  assert.equal(sent.body, undefined);
  assert.equal(sent.redirect, 'manual');
  assert.equal(sent.headers.TTL, '120');
  assert.deepEqual(result, { code: 429, retry: 61 });
  assert.equal((await sendWake(fixtureUrl, signer, () => new Response(null, { status: 410 }))).code, 410);
});

test('a repeated wake after a lost receipt cannot redisplay a dismissed note; clicks use the fixed room', async () => {
  const handlers = new Map(), saved = new Map(), calls = [], notes = [], opened = [];
  saved.set('binding', { token: 'private-fixture' });
  let confirmed = false, loseReceipt = true;
  const ctx = { location: { origin: 'https://example.invalid' },
    registration: { showNotification: (title, options) => notes.push([title, options]) },
    addEventListener: (name, handler) => handlers.set(name, handler),
    clients: { matchAll: async () => [], openWindow: url => opened.push(url) },
    fetch: async (url, options) => {
      assert.equal(url, '/api/reminders/receipt');
      const { token, shown } = JSON.parse(options.body); assert.equal(token, 'private-fixture');
      calls.push(shown);
      if (shown && loseReceipt) { loseReceipt = false; return new Response(null, { status: 503 }); }
      if (shown) confirmed = true;
      return Response.json(confirmed ? [] : ['fixture-id']);
    } };
  listenForReminders(ctx, { get: k => structuredClone(saved.get(k)), put: (k, v) => saved.set(k, v) });
  function event(name, extras) {
    let done;
    handlers.get(name)({ ...extras, waitUntil: promise => { done = promise; } });
    return done;
  }
  await assert.rejects(event('push'));
  await event('push'); await event('push');
  assert.equal(notes.length, 1); assert.equal(notes[0][1].tag, 'daisy-reminder-fixture-id');
  assert.deepEqual(calls, [null, ['fixture-id'], null, ['fixture-id'], null]);
  saved.delete('binding');
  await event('push'); assert.equal(calls.length, 5);
  await event('notificationclick', { notification: { close() {}, data: { url: 'https://example.org' } } });
  assert.deepEqual(opened, ['https://example.invalid/?panel=reminders']);
});

test('a wake sends only to database-leased endpoints, finishes every lease and refuses unconfigured senders', async () => {
  const secret = 'dummy-worker-'.repeat(4), calls = [], sent = [];
  const signer = pushSigner(JSON.stringify(jwk), pub, 'mailto:fixture@example.invalid');
  const leased = [{ device_id: 'd1', lease_id: 'l1', endpoint: fixtureUrl },
    { device_id: 'd2', lease_id: 'l2', endpoint: 'https://attacker.example/collect' }];
  const rpc = async (name, args) => { calls.push([name, args]); return name === 'room_push_claim' ? leased : null; };
  await deliverDue(secret, signer, rpc, async (url, config) => { sent.push([url, config]); return new Response(null, { status: 201 }); });
  assert.deepEqual(sent.map(s => s[0]), [fixtureUrl]);
  assert.equal(sent[0][1].body, undefined);
  assert.ok(!JSON.stringify(sent[0][1].headers).includes(secret));
  assert.deepEqual(calls[0], ['room_push_claim', { p_secret: secret }]);
  assert.deepEqual(calls.slice(1).map(c => [c[1].p_device, c[1].p_lease, c[1].p_code]).sort(), [['d1', 'l1', 201], ['d2', 'l2', 410]]);
  for (const bad of [undefined, '', 'short']) {
    await assert.rejects(deliverDue(bad, signer, async () => { throw Error('Unexpected claim'); }), /not configured/);
  }
  // A misbehaving claim cannot widen one wake past the database's 24-device limit.
  const many = Array.from({ length: 30 }, (_, i) => ({ device_id: 'd' + i, lease_id: 'l' + i, endpoint: fixtureUrl }));
  let count = 0;
  await deliverDue(secret, signer, async name => name === 'room_push_claim' ? many : null, async () => { count++; return new Response(null, { status: 201 }); });
  assert.equal(count, 24);
});

test('wakes on one instance share one claim and a burst after it does no work for ten seconds', async () => {
  let runs = 0, release, clock = 1e12;
  const now = () => clock;
  const gate = new Promise(resolve => { release = resolve; });
  const run = () => { runs++; return gate; };
  const waits = Array.from({ length: 10 }, () => coalesce(run, now));
  release(); await Promise.all(waits);
  assert.equal(runs, 1);
  clock += 9_999;
  await Promise.all(Array.from({ length: 50 }, () => coalesce(async () => { runs++; }, now)));
  assert.equal(runs, 1);
  // The next scheduled minute runs; a failure cools down the same way and does not block later wakes.
  clock += 50_001;
  let fail;
  const failGate = new Promise((_, reject) => { fail = reject; });
  const failing = Array.from({ length: 10 }, () => coalesce(() => { runs++; return failGate; }, now));
  fail(Error('worker secret refused'));
  for (const wait of failing) await assert.rejects(wait, /worker secret refused/);
  assert.equal(runs, 2);
  // Inside the cooldown a refused claim keeps answering as a failure, with no extra claim.
  clock += 9_999;
  await assert.rejects(coalesce(async () => { runs++; }, now), /worker secret refused/);
  assert.equal(runs, 2);
  // After it, a working claim runs once and succeeds, and that success is what the next cooldown reuses.
  clock += 1;
  await coalesce(async () => { runs++; }, now);
  assert.equal(runs, 3);
  await coalesce(async () => { runs++; throw Error('unexpected'); }, now);
  assert.equal(runs, 3);
  // A run that throws before returning a promise (such as a bad signing key) also cools down as a failure.
  clock += 10_000;
  await assert.rejects(coalesce(() => { runs++; throw Error('bad key'); }, now), /bad key/);
  await assert.rejects(coalesce(async () => { runs++; }, now), /bad key/);
  assert.equal(runs, 4);
});
