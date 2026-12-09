import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PASSWORD_MIN_LENGTH, passwordIssue, changePasswordOnServer, planPasswordReset,
} from '../src/lib/account-security.ts';
import { parseAuthRedirect } from '../src/lib/auth-redirect.ts';
import {
  accountCodeVi, passwordIssueVi, readUsernameChange, usernameChangeMessageVi,
} from '../src/lib/auth-messages.ts';

const user = { id: 'u1', email: 'daisy@example.com' };
const good = { currentPassword: 'old-password', newPassword: 'new-password-1' };

/** Records which Supabase calls ran so a test can assert what was (not) touched. */
function changeDeps(over = {}) {
  const calls = [];
  const deps = {
    calls,
    getUser: async token => { calls.push('getUser'); return token === 'good-token' ? user : null; },
    checkCurrentPassword: async (email, password) => {
      calls.push('check');
      assert.equal(email, user.email);
      return password === 'old-password' ? 'ok' : 'wrong';
    },
    updatePassword: async () => { calls.push('update'); return { ok: true }; },
    signOutOthers: async () => { calls.push('others'); return true; },
    isLimited: () => false,
    ...over,
  };
  return deps;
}

test('password policy: 8 characters minimum, 72 bytes maximum', () => {
  assert.equal(PASSWORD_MIN_LENGTH, 8);
  assert.equal(passwordIssue('1234567'), 'too_short');
  assert.equal(passwordIssue('12345678'), null);
  assert.equal(passwordIssue('a'.repeat(72)), null);
  assert.equal(passwordIssue('a'.repeat(73)), 'too_long');
  // bcrypt counts bytes: 37 two-byte characters are 74 bytes although only 37 characters long.
  assert.equal(passwordIssue('é'.repeat(37)), 'too_long');
});

test('change password: success verifies the current password, updates, then signs out other sessions', async () => {
  const deps = changeDeps();
  const result = await changePasswordOnServer('good-token', good, deps);
  assert.deepEqual(result, { status: 200, body: { ok: true, othersSignedOut: true } });
  assert.deepEqual(deps.calls, ['getUser', 'check', 'update', 'others']);
});

test('change password: still succeeds when revoking other sessions fails, and says so', async () => {
  const result = await changePasswordOnServer('good-token', good, changeDeps({ signOutOthers: async () => { throw new Error('boom'); } }));
  assert.deepEqual(result, { status: 200, body: { ok: true, othersSignedOut: false } });
});

test('change password: a wrong current password is refused before anything is changed', async () => {
  const deps = changeDeps();
  const result = await changePasswordOnServer('good-token', { ...good, currentPassword: 'guess' }, deps);
  assert.equal(result.status, 403);
  assert.equal(result.body.code, 'wrong_current_password');
  assert.ok(!deps.calls.includes('update') && !deps.calls.includes('others'));
});

test('change password: weak, identical and malformed requests never reach Supabase', async () => {
  for (const [input, status, code] of [
    [{ currentPassword: 'old-password', newPassword: 'short' }, 422, 'weak_password'],
    [{ currentPassword: 'old-password', newPassword: 'a'.repeat(80) }, 422, 'weak_password'],
    [{ currentPassword: 'same-password', newPassword: 'same-password' }, 422, 'same_password'],
    [{ newPassword: good.newPassword }, 400, 'missing'],
    [{ currentPassword: 'old-password' }, 400, 'missing'],
    [null, 400, 'missing'],
    [{ currentPassword: 5, newPassword: ['x'] }, 400, 'missing'],
    [{ currentPassword: 'x'.repeat(2000), newPassword: good.newPassword }, 400, 'missing'],
  ]) {
    const deps = changeDeps();
    const result = await changePasswordOnServer('good-token', input, deps);
    assert.equal(result.status, status, JSON.stringify(input)?.slice(0, 40));
    assert.equal(result.body.code, code);
    assert.deepEqual(deps.calls, []);
  }
});

test('change password: no token or an invalid token is 401 and checks nothing else', async () => {
  const none = changeDeps();
  assert.equal((await changePasswordOnServer('', good, none)).status, 401);
  assert.deepEqual(none.calls, []);
  const bad = changeDeps();
  const result = await changePasswordOnServer('stolen-or-expired', good, bad);
  assert.equal(result.status, 401);
  assert.deepEqual(bad.calls, ['getUser']);
});

test('change password: attempts are limited per account, after the token is verified', async () => {
  const keys = [];
  const deps = changeDeps({ isLimited: key => { keys.push(key); return true; } });
  const result = await changePasswordOnServer('good-token', good, deps);
  assert.equal(result.status, 429);
  assert.equal(result.body.code, 'rate_limited');
  assert.deepEqual(keys, ['password:u1']);
  assert.ok(!deps.calls.includes('check'));
});

test('change password: upstream failures map to codes and never leak raw errors', async () => {
  const cases = [
    [{ updatePassword: async () => ({ ok: false, code: 'weak_password' }) }, 422, 'weak_password'],
    [{ updatePassword: async () => ({ ok: false, code: 'same_password' }) }, 422, 'same_password'],
    [{ updatePassword: async () => ({ ok: false, code: 'current_password_mismatch' }) }, 403, 'wrong_current_password'],
    [{ updatePassword: async () => ({ ok: false, code: 'reauthentication_needed' }) }, 401, 'reauth_needed'],
    [{ updatePassword: async () => ({ ok: false, code: 'unexpected_failure' }) }, 502, 'failed'],
    [{ updatePassword: async () => { throw new Error('db password=hunter2'); } }, 502, 'failed'],
    [{ checkCurrentPassword: async () => 'limited' }, 429, 'rate_limited'],
    [{ checkCurrentPassword: async () => 'error' }, 502, 'failed'],
    [{ checkCurrentPassword: async () => { throw new Error('boom'); } }, 502, 'failed'],
    [{ getUser: async () => { throw new Error('boom'); } }, 502, 'failed'],
  ];
  for (const [over, status, code] of cases) {
    const result = await changePasswordOnServer('good-token', good, changeDeps(over));
    assert.equal(result.status, status, code);
    assert.equal(result.body.code, code);
    assert.doesNotMatch(JSON.stringify(result.body), /hunter2|boom|daisy@example/);
  }
});

// ------------------------------------------------------------ forgot password

function resetDeps(over = {}) {
  const sent = [];
  return {
    sent,
    findEmailByUsername: async name => (name === 'daisy' ? 'daisy@example.com' : null),
    sendRecoveryEmail: async email => { sent.push(email); },
    isLimited: () => false,
    ...over,
  };
}

test('forgot password: a known account and an unknown one get the identical response', async () => {
  const deps = resetDeps();
  const known = planPasswordReset({ identifier: 'daisy' }, deps);
  const unknown = planPasswordReset({ identifier: 'nobody' }, deps);
  const byEmail = planPasswordReset({ identifier: 'Someone@Example.com ' }, deps);
  assert.deepEqual(known.response, unknown.response);
  assert.deepEqual(known.response, byEmail.response);
  assert.deepEqual(known.response, { status: 200, body: { ok: true } });
  // Nothing is looked up or mailed until the response has gone out.
  assert.deepEqual(deps.sent, []);
  await known.task();
  await unknown.task();
  await byEmail.task();
  assert.deepEqual(deps.sent, ['daisy@example.com', 'someone@example.com']);
});

test('forgot password: an unknown username sends nothing and a failing send is swallowed', async () => {
  const quiet = resetDeps();
  await planPasswordReset({ identifier: 'nobody' }, quiet).task();
  assert.deepEqual(quiet.sent, []);

  const logged = [];
  const original = console.error;
  console.error = (...args) => logged.push(args.join(' '));
  try {
    const failing = resetDeps({ sendRecoveryEmail: async () => { throw new Error('smtp down for daisy@example.com'); } });
    await planPasswordReset({ identifier: 'daisy' }, failing).task();
    const failingLookup = resetDeps({ findEmailByUsername: async () => { throw new Error('lookup daisy'); } });
    await planPasswordReset({ identifier: 'daisy' }, failingLookup).task();
  } finally {
    console.error = original;
  }
  assert.equal(logged.length, 2);
  assert.doesNotMatch(logged.join('\n'), /daisy|smtp down/);
});

test('forgot password: a username-only account answers the same and nothing is mailed to its placeholder', async () => {
  const deps = resetDeps({
    findEmailByUsername: async name => (name === 'nomail' ? 'u1@noemail.daisy.invalid' : 'daisy@example.com'),
    canMail: email => !email.endsWith('.invalid'),
  });
  const placeholder = planPasswordReset({ identifier: 'nomail' }, deps);
  const normal = planPasswordReset({ identifier: 'daisy' }, deps);
  assert.deepEqual(placeholder.response, normal.response);
  await placeholder.task();
  await normal.task();
  assert.deepEqual(deps.sent, ['daisy@example.com']);
});

test('forgot password: malformed requests are 400 and send no task', () => {
  for (const input of [null, {}, { identifier: '' }, { identifier: '   ' }, { identifier: 5 }, { identifier: 'x'.repeat(300) }]) {
    const plan = planPasswordReset(input, resetDeps());
    assert.equal(plan.response.status, 400);
    assert.equal(plan.response.body.code, 'missing');
    assert.equal(plan.task, undefined);
  }
});

test('forgot password: requests per identifier are limited and a limited request does nothing', async () => {
  const keys = [];
  const deps = resetDeps({ isLimited: key => { keys.push(key); return keys.length > 2; } });
  const plans = ['Daisy', 'daisy ', 'DAISY'].map(identifier => planPasswordReset({ identifier }, deps));
  assert.deepEqual(keys, ['reset:daisy', 'reset:daisy', 'reset:daisy']);
  assert.deepEqual(plans.map(plan => plan.response.status), [200, 200, 429]);
  assert.equal(plans[2].task, undefined);
});

// ------------------------------------------------------------ redirect + messages

test('auth redirect: recognises a recovery link, an expired link and a plain visit', () => {
  assert.deepEqual(parseAuthRedirect('#access_token=a&refresh_token=r&type=recovery', ''), { recovery: true, error: null });
  assert.deepEqual(
    parseAuthRedirect('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired', ''),
    { recovery: false, error: 'otp_expired' },
  );
  assert.deepEqual(parseAuthRedirect('', '?error=access_denied'), { recovery: false, error: 'access_denied' });
  assert.deepEqual(parseAuthRedirect('', ''), { recovery: false, error: null });
  // An error wins over a recovery type: never treat a failed link as a session.
  assert.equal(parseAuthRedirect('#type=recovery&error_code=otp_expired', '').recovery, false);
  // A signup confirmation is not a recovery.
  assert.equal(parseAuthRedirect('#access_token=a&type=signup', '').recovery, false);
});

test('account messages: known codes translate, unknown ones fall back to a generic line', () => {
  assert.match(accountCodeVi('wrong_current_password'), /hiện tại chưa đúng/);
  assert.match(accountCodeVi('rate_limited'), /Đợi vài phút/);
  assert.match(accountCodeVi('weak_password', 'too_short'), /8 ký tự/);
  assert.match(passwordIssueVi('too_long'), /tối đa/);
  assert.equal(accountCodeVi('some_new_code'), accountCodeVi('failed'));
  assert.equal(accountCodeVi(undefined), accountCodeVi('failed'));
});

test('username change: only well-formed database answers count, and each failure has its own message', () => {
  assert.deepEqual(readUsernameChange({ ok: true, username: 'mai' }), { ok: true, username: 'mai' });
  assert.deepEqual(readUsernameChange({ ok: false, reason: 'taken' }), { ok: false, reason: 'taken', retry_after_seconds: undefined });
  assert.equal(readUsernameChange({ ok: true }), null);
  assert.equal(readUsernameChange({ ok: false, reason: 'weird' }), null);
  assert.equal(readUsernameChange(null), null);
  assert.equal(readUsernameChange('ok'), null);
  assert.match(usernameChangeMessageVi({ ok: false, reason: 'taken' }), /có người dùng rồi/);
  assert.match(usernameChangeMessageVi({ ok: false, reason: 'invalid' }), /3 đến 20/);
  assert.match(usernameChangeMessageVi({ ok: false, reason: 'cooldown', retry_after_seconds: 1500 }), /25 phút/);
  assert.match(usernameChangeMessageVi({ ok: false, reason: 'cooldown' }), /1 phút/);
  assert.match(usernameChangeMessageVi({ ok: false, reason: 'unauthenticated' }), /Phiên đăng nhập/);
});
