import { openDB } from 'idb';

const DB_NAME = 'notes-db';
const STORE = 'notes';

export const TRASH_RETENTION_DAYS = 7;

// Adding new fields (color, tags, trashed, …) does NOT need a DB version bump —
// IndexedDB objects are schemaless. Only new stores or indexes require a version + upgrade.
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

export function extractTags(text = '') {
  const matches = text.match(/(?:^|\s)#([\p{L}\p{N}_-]{1,30})/gu) || [];
  return [...new Set(matches.map((m) => m.slice(1).toLowerCase()))];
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
  const existing = note.id ? await db.get(STORE, note.id) : null;

  // Merge into the existing record so fields not sent by the editor survive.
  const patch = Object.fromEntries(
    Object.entries(note).filter(([, v]) => v !== undefined)
  );
  const body = patch.body ?? existing?.body ?? '';

  const record = {
    ...(existing || {}),
    ...patch,
    id: note.id || crypto.randomUUID(),
    body,
    tags: extractTags(body),
    updatedAt: Date.now(),
    pendingSync: true // cleared by syncPendingNotes() once the server accepts the note
  };
  await db.put(STORE, record);
  return record;
}

// Soft delete → moves to trash; purge happens after the retention window.
export async function deleteNote(id) {
  const db = await getDb();
  const note = await db.get(STORE, id);
  if (note) {
    note.trashed = true;
    note.trashedAt = Date.now();
    await db.put(STORE, note);
  }
}

export async function untrashNote(id) {
  const db = await getDb();
  const note = await db.get(STORE, id);
  if (note) {
    note.trashed = false;
    delete note.trashedAt;
    await db.put(STORE, note);
  }
}

export async function deleteForever(id) {
  const db = await getDb();
  await db.delete(STORE, id);
}

export async function emptyTrash() {
  const db = await getDb();
  const tx = db.transaction(STORE, 'readwrite');
  const all = await tx.store.getAll();
  await Promise.all(all.filter((n) => n.trashed).map((n) => tx.store.delete(n.id)));
  await tx.done;
}

// Remove trashed notes older than the retention window; runs on app start.
export async function cleanupTrash() {
  const db = await getDb();
  const cutoff = Date.now() - TRASH_RETENTION_DAYS * 86_400_000;
  const tx = db.transaction(STORE, 'readwrite');
  const all = await tx.store.getAll();
  await Promise.all(
    all.filter((n) => n.trashed && (n.trashedAt ?? 0) < cutoff).map((n) => tx.store.delete(n.id))
  );
  await tx.done;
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
