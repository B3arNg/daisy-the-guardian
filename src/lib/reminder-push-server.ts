import { createHash, createPrivateKey, createPublicKey, sign, timingSafeEqual } from 'node:crypto';

const destinations = /^https:\/\/(?:fcm\.googleapis\.com\/(?:fcm\/send|wp)\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/|(?:[a-z0-9-]+\.)?push\.apple\.com\/|[a-z0-9-]+\.notify\.windows\.com\/)[A-Za-z0-9_~.:%/?=&-]+$/;
export const isPushDestination = (value: string) => value.length <= 2048 && destinations.test(value)
  && !/[\s\\#@]/.test(value);

export function validWorker(authorization: string | null, secret: string | undefined) {
  if (!secret || secret.length < 32 || !authorization) return false;
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(authorization), hash('Bearer ' + secret));
}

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
