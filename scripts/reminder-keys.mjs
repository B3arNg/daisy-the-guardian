import { createHash, generateKeyPairSync, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const [contact, file] = process.argv.slice(2);
if (!/^mailto:[^\s@]+@[^\s@]+$/.test(contact || '') || !file) {
  throw Error('Usage: node scripts/reminder-keys.mjs mailto:owner@example.org .env.reminders.local');
}
const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const jwk = privateKey.export({ format: 'jwk' });
const key = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]);
const secret = randomBytes(40).toString('hex');
writeFileSync(file, [
  'NEXT_PUBLIC_ROOM_PUSH_KEY=' + key.toString('base64url'),
  "ROOM_PUSH_PRIVATE_JWK='" + JSON.stringify(jwk) + "'",
  'ROOM_PUSH_CONTACT=' + contact,
  'ROOM_PUSH_WORKER_SECRET=' + secret,
  'ROOM_PUSH_WORKER_HASH=' + createHash('sha256').update(secret).digest('hex'),
  '',
].join('\n'), { flag: 'wx', mode: 0o600 });
console.log('Created a private reminder configuration file.');
