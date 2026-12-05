const DATABASE_NAME = 'm-lab-browser-workspace';
const DATABASE_VERSION = 1;
let databasePromise;

function openDatabase() {
  if (databasePromise) return databasePromise;
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains('files')) {
        const files = database.createObjectStore('files', { keyPath: 'id' });
        files.createIndex('name', 'name', { unique: false });
      }
      if (!database.objectStoreNames.contains('values')) {
        database.createObjectStore('values', { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open local workspace storage.'));
  });
  return databasePromise;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Local storage request failed.'));
  });
}

export async function listFiles() {
  const database = await openDatabase();
  const files = await requestResult(database.transaction('files', 'readonly').objectStore('files').getAll());
  return files.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export async function saveFile(file) {
  const database = await openDatabase();
  const record = { ...file, updatedAt: Date.now() };
  await requestResult(database.transaction('files', 'readwrite').objectStore('files').put(record));
  return record;
}

export async function deleteFile(id) {
  const database = await openDatabase();
  await requestResult(database.transaction('files', 'readwrite').objectStore('files').delete(id));
}

export async function findFileByName(reference) {
  const files = await listFiles();
  const requested = String(reference).replace(/\\/g, '/').split('/').filter(Boolean).at(-1);
  return files.find((file) => file.name === requested || file.id === reference) ?? null;
}

export async function getStoredValue(key) {
  const database = await openDatabase();
  const record = await requestResult(database.transaction('values', 'readonly').objectStore('values').get(key));
  return record?.value;
}

export async function setStoredValue(key, value) {
  const database = await openDatabase();
  await requestResult(database.transaction('values', 'readwrite').objectStore('values').put({ key, value }));
}
