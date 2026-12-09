import assert from 'node:assert/strict';
import test from 'node:test';
import { addEmailOnServer, parseEmail } from '../src/lib/account-email.ts';
import { isPlaceholderEmail } from '../src/lib/placeholder-email.ts';

const PLACEHOLDER = 'u1@noemail.daisy.invalid';
const good = { email: ' New.Person@Example.com ', currentPassword: 'correct horse' };

function deps(over = {}) {
  const calls = { change: [], checked: [] };
  return {
    calls,
    isPlaceholder: isPlaceholderEmail,
    isLimited: () => false,
    getUser: async () => ({ id: 'user-1', email: PLACEHOLDER }),
    checkCurrentPassword: async (email, pw) => { calls.checked.push([email, pw]); return 'ok'; },
    requestChange: async (token, current, next) => { calls.change.push([token, current, next]); return { ok: true }; },
    ...over,
  };
}

test('parseEmail: loose shape check, lowercased, bounded', () => {
  assert.equal(parseEmail(' A@B.co '), 'a@b.co');
  for (const bad of ['', 'a', 'a@b', 'a b@c.com', '@c.com', 'a@.com', 'a@b.c', 5, null, `${'x'.repeat(250)}@b.com`]) assert.equal(parseEmail(bad), null, String(bad));
});

test('the owner asks, the password is re-checked, the confirmation goes to the new address only', async () => {
  const d = deps();
  const res = await addEmailOnServer('tok', good, d);
  assert.deepEqual(res, { status: 200, body: { ok: true } });
  assert.deepEqual(d.calls.checked, [[PLACEHOLDER, 'correct horse']]);
  assert.deepEqual(d.calls.change, [['tok', PLACEHOLDER, 'new.person@example.com']]);
});

test('every refusal happens before Supabase is asked to mail anything', async () => {
  const cases = [
    ['', good, {}, 401, 'unauthorized'],
    ['tok', { currentPassword: 'x' }, {}, 400, 'missing'],
    ['tok', { email: 'a@b.com' }, {}, 400, 'missing'],
    ['tok', { email: 'not an email', currentPassword: 'x' }, {}, 422, 'invalid_email'],
    ['tok', { email: 'u2@noemail.daisy.invalid', currentPassword: 'x' }, {}, 422, 'invalid_email'],
    ['tok', good, { getUser: async () => null }, 401, 'unauthorized'],
    ['tok', good, { getUser: async () => { throw new Error('x'); } }, 502, 'failed'],
    ['tok', good, { getUser: async () => ({ id: 'u', email: 'real@example.com' }) }, 409, 'has_email'],
    ['tok', good, { isLimited: () => true }, 429, 'rate_limited'],
    ['tok', good, { checkCurrentPassword: async () => 'wrong' }, 403, 'wrong_current_password'],
    ['tok', good, { checkCurrentPassword: async () => 'limited' }, 429, 'rate_limited'],
    ['tok', good, { checkCurrentPassword: async () => 'error' }, 502, 'failed'],
  ];
  for (const [token, input, over, status, code] of cases) {
    const d = deps(over);
    const res = await addEmailOnServer(token, input, d);
    assert.equal(res.status, status, code);
    assert.equal(res.body.code, code);
    assert.equal(d.calls.change.length, 0, `${code}: nothing was requested`);
  }
});

test('an address that is already registered answers exactly like a sent mail', async () => {
  const taken = deps({ requestChange: async () => ({ ok: false, code: 'email_exists' }) });
  const sent = deps();
  assert.deepEqual(await addEmailOnServer('tok', good, taken), await addEmailOnServer('tok', good, sent));
});

test('Supabase failures map to codes, never to raw text', async () => {
  const cases = [
    [{ ok: false, code: 'over_email_send_rate_limit' }, 429, 'rate_limited'],
    [{ ok: false, code: 'email_address_invalid' }, 422, 'invalid_email'],
    [{ ok: false, code: 'unexpected_failure' }, 502, 'failed'],
    [{ ok: false }, 502, 'failed'],
  ];
  for (const [result, status, code] of cases) {
    const res = await addEmailOnServer('tok', good, deps({ requestChange: async () => result }));
    assert.deepEqual(res, { status, body: { code } });
  }
  const thrown = await addEmailOnServer('tok', good, deps({ requestChange: async () => { throw new Error('smtp new.person@example.com'); } }));
  assert.deepEqual(thrown, { status: 502, body: { code: 'failed' } });
  assert.doesNotMatch(JSON.stringify(thrown), /smtp|example/);
});
