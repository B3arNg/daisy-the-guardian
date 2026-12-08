import { createPrivateKey, createPublicKey, sign } from 'node:crypto';

const destinations = /^https:\/\/(?:fcm\.googleapis\.com\/(?:fcm\/send|wp)\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/|(?:[a-z0-9-]+\.)?push\.apple\.com\/|[a-z0-9-]+\.notify\.windows\.com\/)[A-Za-z0-9_~.:%/?=&-]+$/;
export const isPushDestination = (value: string) => value.length <= 2048 && destinations.test(value)
  && !/[\s\\#@]/.test(value);

export async function pushRpc(name: string, args: object) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw Error('Room storage unavailable');
  // Legacy anon JWTs and newer publishable keys both work as the apikey.
  const response = await fetch(new URL('/rest/v1/rpc/' + name, url), {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error('Reminder storage request failed');
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}

export function pushSigner(privateJwk: string, expectedPublic: string, subject: string) {
  if (!/^(mailto:[^\s@]+@[^\s@]+|https:\/\/[^\s]+)$/.test(subject)) throw Error('Missing VAPID contact');
  const key = createPrivateKey({ key: JSON.parse(privateJwk), format: 'jwk' });
  const jwk = createPublicKey(key).export({ format: 'jwk' });
  if (jwk.crv !== 'P-256' || !jwk.x || !jwk.y) throw Error('Invalid VAPID key');
  const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url');
  if (publicKey !== expectedPublic) throw Error('VAPID keys do not match');
  return (endpoint: string) => {
    const encode = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
    const unsigned = encode({ typ: 'JWT', alg: 'ES256' }) + '.' + encode({
      aud: new URL(endpoint).origin, sub: subject, exp: Math.floor(Date.now() / 1000) + 3600,
    });
    const signature = sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    return 'vapid t=' + unsigned + '.' + signature + ', k=' + publicKey;
  };
}

export async function sendWake(endpoint: string, authorize: (s: string) => string, transport = fetch) {
  if (!isPushDestination(endpoint)) return { code: 410, retry: 0 };
  try {
    const response = await transport(endpoint, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(6000),
      headers: { Authorization: authorize(endpoint), TTL: '120', Urgency: 'normal', Topic: 'daisy-reminders' },
    });
    const retry = response.headers.get('retry-after') || '0';
    const seconds = /^\d+$/.test(retry) ? Number(retry) : (Date.parse(retry) - Date.now()) / 1000;
    await response.body?.cancel();
    return { code: response.status, retry: Number.isFinite(seconds) ? Math.min(3600, Math.max(0, Math.ceil(seconds))) : 0 };
  } catch {
    // The provider may have accepted a request even when its response was lost.
    return { code: 0, retry: 0 };
  }
}

type Rpc = (name: string, args: object) => Promise<unknown>;
type Leased = { device_id: string; lease_id: string; endpoint: string };

// A wake carries no credential and nothing from it is read. The server authenticates to the
// database itself; the database picks due devices, leases each for two minutes (at most 24 per
// claim) and supplies their enrolled endpoints. Repeated or forged wakes therefore add no sends.
export async function deliverDue(secret: string | undefined, authorize: (endpoint: string) => string,
  rpc: Rpc = pushRpc, transport = fetch) {
  if (!secret || secret.length < 32) throw Error('Reminder sender is not configured');
  const devices = (await rpc('room_push_claim', { p_secret: secret }) ?? []) as Leased[];
  await Promise.all(devices.slice(0, 24).map(async device => {
    const result = await sendWake(device.endpoint, authorize, transport);
    await rpc('room_push_finish', { p_secret: secret, p_device: device.device_id, p_lease: device.lease_id,
      p_code: result.code, p_retry: result.retry });
  }));
}

// Concurrent wakes on one server instance share a single database claim, and wakes within ten seconds
// after a claim settles reuse its outcome without further work: a refused or failed claim keeps
// answering as a failure until the cooldown ends. The scheduler wakes at most once a minute, so this
// only bounds unsolicited traffic: any wake that does run delivers everything due at that moment.
let last: Promise<void> | undefined;
let until = -Infinity;
export function coalesce(run: () => Promise<void>, now = Date.now) {
  if (last && now() < until) return last;
  let started: Promise<void>;
  try { started = run(); } catch (error) { started = Promise.reject(error); }
  until = Infinity;
  last = started.finally(() => { until = now() + 10_000; });
  last.catch(() => {});
  return last;
}
