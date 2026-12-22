// Minimal IndexedDB wrapper for storing notes locally (offline-first).

const DB_NAME = 'notes-pwa'
const DB_VERSION = 1
const STORE = 'notes'

let dbPromise

function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' })
          store.createIndex('updatedAt', 'updatedAt')
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  }
  return dbPromise
}

async function runStore(mode, fn) {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode)
    const store = transaction.objectStore(STORE)
    const result = fn(store)
    transaction.oncomplete = () => resolve(result?.__request ? result.value : result)
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () => reject(transaction.error)
  })
}

function wrapRequest(request) {
  return { __request: true, get value() { return request.result } }
}

// Returns a brand-new (unsaved) note object.
export function createNote() {
  return {
    id: crypto.randomUUID(),
    title: '',
    content: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }
}

// All notes, newest updated first.
export async function getAllNotes() {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readonly')
    const request = transaction.objectStore(STORE).getAll()
    request.onsuccess = () => {
      const notes = request.result || []
      notes.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      resolve(notes)
    }
    request.onerror = () => reject(request.error)
  })
}

// Insert or update a note (strips internal flags and refreshes updatedAt).
export async function saveNote(note) {
  const { ...clean } = note
  clean.updatedAt = Date.now()
  if (!clean.createdAt) clean.createdAt = clean.updatedAt
  await runStore('readwrite', (store) => wrapRequest(store.put(clean)))
  return clean
}

export async function deleteNote(id) {
  await runStore('readwrite', (store) => wrapRequest(store.delete(id)))
}
