/**
 * The one switch between the two ways the site opens. Off (the default): anyone can walk into the
 * room and use it as a guest; their data stays in this browser, and an account is optional.
 * On: the sign-in screen comes first, as before guest mode existed.
 *
 * It is a build-time setting: set NEXT_PUBLIC_DAISY_REQUIRE_SIGN_IN=true and rebuild/redeploy.
 * Import-free so `node --test` covers it.
 */
export function signInRequired(value: string | undefined): boolean {
  return ['1', 'true', 'yes', 'on'].includes((value ?? '').trim().toLowerCase());
}
