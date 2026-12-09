import assert from 'node:assert/strict';
import test from 'node:test';
import { signUpOnServer } from '../src/lib/server-sign-up.ts';
import { passwordIssue } from '../src/lib/account-security.ts';
import { parseUsername } from '../src/lib/username.ts';
import { PLACEHOLDER_EMAIL_DOMAIN, isPlaceholderEmail, newPlaceholderEmail, realEmail } from '../src/lib/placeholder-email.ts';

const good = { username: ' Daisy.Cat ', password: 'correct horse' };

function deps(over = {}) {
  const calls = { created: [], signedIn: [] };
  let n = 0;
  return {
    calls,
    isLimited: () => false,
    parseUsername,
    passwordIssue,
    placeholderEmail: () => newPlaceholderEmail(String(++n).padStart(32, '0')),
    usernameTaken: async () => false,
    createAccount: async input => { calls.created.push(input); return { ok: true }; },
    signIn: async (email, password) => { calls.signedIn.push([email, password]); return { session: { access_token: 'a', refresh_token: 'r' }, error: null }; },
    ...over,
  };
}

test('sign-up creates a confirmed-style account with a placeholder email and returns only the session', async () => {
  const d = deps();
  const res = await signUpOnServer('1.2.3.4', good, d);
  assert.deepEqual(res, { status: 200, body: { session: { access_token: 'a', refresh_token: 'r' } } });
  assert.equal(d.calls.created.length, 1);
  const made = d.calls.created[0];
  assert.equal(made.username, 'daisy.cat');
  assert.equal(isPlaceholderEmail(made.email), true);
  assert.doesNotMatch(made.email.split('@')[0], /daisy|cat/);
  assert.deepEqual(d.calls.signedIn, [[made.email, 'correct horse']]);
  assert.doesNotMatch(JSON.stringify(res), /noemail|invalid/);
});

test('sign-up uses the same username and password rules as the rest of the app', async () => {
  const cases = [
    [{ username: 'ab', password: 'correct horse' }, 422, 'invalid_username'],
    [{ username: 'Có dấu', password: 'correct horse' }, 422, 'invalid_username'],
    [{ username: 'x'.repeat(21), password: 'correct horse' }, 422, 'invalid_username'],
    [{ username: 'daisy', password: 'short' }, 422, 'weak_password'],
    [{ username: 'daisy', password: 'x'.repeat(73) }, 422, 'weak_password'],
    [{ username: '', password: 'correct horse' }, 400, 'missing'],
    [{ username: 'daisy' }, 400, 'missing'],
    [null, 400, 'missing'],
    [{ username: 'daisy', password: 'p'.repeat(2000) }, 400, 'missing'],
  ];
  for (const [input, status, code] of cases) {
    const d = deps();
    const res = await signUpOnServer('ip', input, d);
    assert.equal(res.status, status, code);
    assert.equal(res.body.code, code);
    assert.equal(d.calls.created.length, 0, 'no account is created for a refused request');
  }
});

test('sign-up says "name taken" before creating anything', async () => {
  const d = deps({ usernameTaken: async () => true });
  const res = await signUpOnServer('ip', good, d);
  assert.deepEqual(res, { status: 409, body: { code: 'username_taken' } });
  assert.equal(d.calls.created.length, 0);
});

test('sign-up: losing a race for the name is told apart from a real failure', async () => {
  let lookups = 0;
  const race = deps({
    usernameTaken: async () => ++lookups > 1,
    createAccount: async () => ({ ok: false, code: 'unexpected_failure', status: 500 }),
  });
  assert.deepEqual(await signUpOnServer('ip', good, race), { status: 409, body: { code: 'username_taken' } });

  const broken = deps({ createAccount: async () => ({ ok: false, code: 'unexpected_failure', status: 500 }) });
  assert.deepEqual(await signUpOnServer('ip', good, broken), { status: 502, body: { code: 'failed' } });

  const limited = deps({ createAccount: async () => ({ ok: false, code: 'over_request_rate_limit', status: 429 }) });
  assert.equal((await signUpOnServer('ip', good, limited)).status, 429);

  const lookupDown = deps({ usernameTaken: async () => { throw new Error('db down'); } });
  const down = await signUpOnServer('ip', good, lookupDown);
  assert.equal(down.status, 502);
  assert.equal(lookupDown.calls.created.length, 0);
});

test('sign-up is limited per IP, before anything else runs', async () => {
  const seen = [];
  const d = deps({ isLimited: key => { seen.push(key); return true; }, usernameTaken: async () => { throw new Error('must not run'); } });
  assert.deepEqual(await signUpOnServer('9.9.9.9', good, d), { status: 429, body: { code: 'rate_limited' } });
  assert.deepEqual(seen, ['signup-ip:9.9.9.9']);
  assert.equal(d.calls.created.length, 0);
});

test('sign-up: if only the automatic sign-in fails, the account stays and the answer says so', async () => {
  const d = deps({ signIn: async () => ({ session: null, error: { code: 'unexpected_failure' } }) });
  assert.deepEqual(await signUpOnServer('ip', good, d), { status: 502, body: { code: 'created_not_signed_in' } });
  assert.equal(d.calls.created.length, 1);
});

test('no sign-up answer carries the password, the placeholder or a thrown message', async () => {
  const d = deps({ createAccount: async () => { throw new Error('boom correct horse u0@noemail.daisy.invalid'); } });
  const res = await signUpOnServer('ip', good, d);
  assert.doesNotMatch(JSON.stringify(res), /correct horse|noemail|boom/);
});

test('placeholder addresses: recognised, never real, random per account', () => {
  const a = newPlaceholderEmail('ab12');
  assert.equal(a, `uab12@${PLACEHOLDER_EMAIL_DOMAIN}`);
  assert.equal(isPlaceholderEmail(a), true);
  assert.equal(isPlaceholderEmail(' U1@NOEMAIL.DAISY.INVALID '), true);
  assert.equal(isPlaceholderEmail('daisy@example.com'), false);
  assert.equal(isPlaceholderEmail('x@noemail.daisy.invalid.example.com'), false);
  assert.equal(isPlaceholderEmail(null), false);
  assert.equal(realEmail(a), null);
  assert.equal(realEmail('daisy@example.com'), 'daisy@example.com');
  assert.ok(PLACEHOLDER_EMAIL_DOMAIN.endsWith('.invalid'));
});
