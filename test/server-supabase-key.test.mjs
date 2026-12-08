import test from 'node:test';
import assert from 'node:assert/strict';
import { selectServerSupabaseKey, isVercelRuntime } from '../src/lib/server-supabase-key.ts';

// Fictional fixture values; they only need the right shape.
const appKey = 'sb_secret_appOwnedFixtureKey_0001';
const managedKey = 'sb_secret_managedFixtureKey-0002';
const legacyJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2ln';

const noValues = result => {
  const text = JSON.stringify(result.ok ? { source: result.source } : result);
  for (const value of [appKey, managedKey, legacyJwt]) assert.ok(!text.includes(value));
};

for (const vercelEnv of ['production', 'preview', 'development']) {
  test(`Vercel ${vercelEnv}: uses the app-owned key even when the managed name holds another valid secret`, () => {
    const result = selectServerSupabaseKey({
      VERCEL: '1', VERCEL_ENV: vercelEnv,
      DAISY_SUPABASE_SECRET_KEY: appKey, SUPABASE_SERVICE_ROLE_KEY: managedKey,
    });
    assert.deepEqual(result, { ok: true, key: appKey, source: 'DAISY_SUPABASE_SECRET_KEY' });
  });

  test(`Vercel ${vercelEnv}: ignores a valid managed secret when the app-owned key is missing`, () => {
    const result = selectServerSupabaseKey({ VERCEL: '1', VERCEL_ENV: vercelEnv, SUPABASE_SERVICE_ROLE_KEY: managedKey });
    assert.equal(result.ok, false);
    assert.match(result.reason, /DAISY_SUPABASE_SECRET_KEY is not set/);
    noValues(result);
  });
}

test('Vercel is detected from VERCEL_ENV alone or VERCEL=1 alone', () => {
  assert.equal(isVercelRuntime({ VERCEL_ENV: 'production' }), true);
  assert.equal(isVercelRuntime({ VERCEL: '1' }), true);
  assert.equal(isVercelRuntime({}), false);
  assert.equal(isVercelRuntime({ VERCEL_ENV: '  ' }), false);
  assert.equal(selectServerSupabaseKey({ VERCEL: '1', SUPABASE_SERVICE_ROLE_KEY: managedKey }).ok, false);
});

test('Vercel: a legacy JWT or publishable key in the app-owned name fails closed', () => {
  for (const bad of [legacyJwt, 'sb_publishable_fixture_0003', 'sb_secret_', 'sb_secret_has space']) {
    const result = selectServerSupabaseKey({ VERCEL_ENV: 'production', DAISY_SUPABASE_SECRET_KEY: bad, SUPABASE_SERVICE_ROLE_KEY: managedKey });
    assert.equal(result.ok, false, bad);
    assert.match(result.reason, /DAISY_SUPABASE_SECRET_KEY is set but is not a Supabase secret key/);
    noValues(result);
  }
});

test('Vercel: the original bug (legacy JWT in the managed name) can no longer be selected', () => {
  const result = selectServerSupabaseKey({ VERCEL_ENV: 'production', DAISY_SUPABASE_SECRET_KEY: appKey, SUPABASE_SERVICE_ROLE_KEY: legacyJwt });
  assert.deepEqual(result, { ok: true, key: appKey, source: 'DAISY_SUPABASE_SECRET_KEY' });
});

test('off Vercel: prefers the app-owned key, then accepts the local fallback name', () => {
  assert.deepEqual(
    selectServerSupabaseKey({ DAISY_SUPABASE_SECRET_KEY: appKey, SUPABASE_SERVICE_ROLE_KEY: managedKey }),
    { ok: true, key: appKey, source: 'DAISY_SUPABASE_SECRET_KEY' },
  );
  assert.deepEqual(
    selectServerSupabaseKey({ SUPABASE_SERVICE_ROLE_KEY: ` ${managedKey}\n` }),
    { ok: true, key: managedKey, source: 'SUPABASE_SERVICE_ROLE_KEY' },
  );
});

test('off Vercel: a legacy JWT fails closed, and an invalid app-owned key does not fall through', () => {
  const legacy = selectServerSupabaseKey({ SUPABASE_SERVICE_ROLE_KEY: legacyJwt });
  assert.equal(legacy.ok, false);
  assert.match(legacy.reason, /SUPABASE_SERVICE_ROLE_KEY is set but is not/);
  noValues(legacy);

  const invalidApp = selectServerSupabaseKey({ DAISY_SUPABASE_SECRET_KEY: legacyJwt, SUPABASE_SERVICE_ROLE_KEY: managedKey });
  assert.equal(invalidApp.ok, false);
  assert.match(invalidApp.reason, /DAISY_SUPABASE_SECRET_KEY is set but is not/);
});

test('off Vercel: nothing configured fails closed with names only', () => {
  const result = selectServerSupabaseKey({ DAISY_SUPABASE_SECRET_KEY: '  ' });
  assert.deepEqual(result, { ok: false, reason: 'Neither DAISY_SUPABASE_SECRET_KEY nor SUPABASE_SERVICE_ROLE_KEY is set.' });
});
