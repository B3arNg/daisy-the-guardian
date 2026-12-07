/** An open panel can outlive its connection or a visit to another device. */
export function onRoomReturn(refresh: () => void) {
  const read = () => { if (!document.hidden) refresh(); };
  window.addEventListener('focus', read);
  window.addEventListener('pageshow', read);
  window.addEventListener('online', read);
  document.addEventListener('visibilitychange', read);
  return () => {
    window.removeEventListener('focus', read);
    window.removeEventListener('pageshow', read);
    window.removeEventListener('online', read);
    document.removeEventListener('visibilitychange', read);
  };
}
