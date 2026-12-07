// Shared by the signed-in page and the background service worker.
/** @param {IDBTransactionMode} mode @param {(store: IDBObjectStore) => IDBRequest} operation */
function transact(mode, operation) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('daisy-reminder-device', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('state');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction('state', mode);
      const request = operation(transaction.objectStore('state'));
      transaction.oncomplete = () => { db.close(); resolve(request.result); };
      transaction.onabort = () => { db.close(); reject(transaction.error || request.error); };
    };
  });
}
export const reminderStore = {
  /** @param {string} key */
  get: key => transact('readonly', store => store.get(key)),
  /** @param {string} key @param {unknown} value */
  put: (key, value) => transact('readwrite', store => store.put(value, key)),
  /** @param {string} key */
  remove: key => transact('readwrite', store => store.delete(key)),
};
