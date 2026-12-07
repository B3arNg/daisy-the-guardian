const returnKey = 'daisy:reminder-return';

export function wantsReminders() {
  return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('panel') === 'reminders';
}
export function rememberOAuthDestination() {
  // Some providers return to the site's registered root. Preserve this tab's fixed destination.
  try {
    if (wantsReminders()) sessionStorage.setItem(returnKey, String(Date.now() + 15 * 60_000));
    else sessionStorage.removeItem(returnKey);
  } catch { /* The fixed query still works when session storage is unavailable. */ }
}
export function opensReminders() {
  if (wantsReminders()) return true;
  try { return Number(sessionStorage.getItem(returnKey)) > Date.now(); } catch { return false; }
}
export function clearReminderReturn() {
  try { sessionStorage.removeItem(returnKey); } catch { /* Storage is optional. */ }
}
