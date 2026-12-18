// Saves uploaded files in the browser's IndexedDB, so they survive a refresh.
// This is local to one browser. Swap these functions for API calls when a server exists.

const DB_NAME = 'gbed-personal-media'
const STORE = 'files'

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run(mode, fn) {
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode)
    const req = fn(tx.objectStore(STORE))
    tx.oncomplete = () => resolve(req?.result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error || new Error('This browser could not save the file.')) // e.g. its storage is full
  })
}

export const mediaDb = {
  all: () => run('readonly', (s) => s.getAll()),
  put: (record) => run('readwrite', (s) => s.put(record)),
  remove: (id) => run('readwrite', (s) => s.delete(id)),
}
