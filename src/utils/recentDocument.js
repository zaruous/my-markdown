const DB_NAME = 'mdview';
const STORE_NAME = 'recent_documents';
const RECENT_DOCUMENT_KEY = 'last-opened';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
  });
}

export async function loadRecentDocument() {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(RECENT_DOCUMENT_KEY);

    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error || new Error('IndexedDB read failed'));
    tx.oncomplete = () => db.close();
  });
}

export async function saveRecentDocument(document) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const payload = {
      markdown: document.markdown ?? '',
      sourceLabel: document.sourceLabel ?? '',
      updatedAt: new Date().toISOString(),
    };
    const request = store.put(payload, RECENT_DOCUMENT_KEY);

    request.onsuccess = () => resolve(payload);
    request.onerror = () => reject(request.error || new Error('IndexedDB write failed'));
    tx.oncomplete = () => db.close();
  });
}
