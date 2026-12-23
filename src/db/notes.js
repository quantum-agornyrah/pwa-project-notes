import { openDB } from 'idb';

const DB_NAME = 'notes-db';
const STORE = 'notes';

function getDb() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt');
      }
    }
  });
}

export async function getAllNotes() {
  const db = await getDb();
  const notes = await db.getAll(STORE);
  return notes.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getNote(id) {
  const db = await getDb();
  return db.get(STORE, id);
}

export async function saveNote(note) {
  const db = await getDb();
  const record = {
    ...note,
    id: note.id || crypto.randomUUID(),
    updatedAt: Date.now(),
    pendingSync: true // flag for Chapter 6 background sync
  };
  await db.put(STORE, record);
  return record;
}

export async function deleteNote(id) {
  const db = await getDb();
  await db.delete(STORE, id);
}

export async function togglePin(id) {
  const db = await getDb();
  const note = await db.get(STORE, id);
  if (note) {
    note.pinned = !note.pinned;
    await db.put(STORE, note); // don't touch updatedAt — pinning shouldn't reorder by recency
  }
  return note;
}

export async function restoreNote(record) {
  const db = await getDb();
  await db.put(STORE, record); // re-insert as-is, for undoing a delete
  return record;
}

export async function clearSyncFlags(ids) {
  const db = await getDb();
  const tx = db.transaction(STORE, 'readwrite');
  await Promise.all(
    ids.map(async (id) => {
      const note = await tx.store.get(id);
      if (note) {
        note.pendingSync = false;
        await tx.store.put(note);
      }
    })
  );
  await tx.done;
}
