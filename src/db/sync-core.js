import { getAllNotes, clearSyncFlags } from './notes';
import { API_ENDPOINT } from '../config';

export const SYNC_TAG = 'notes-sync';

// Shared between the page and the service worker — this is the actual sync.
// Throws on any failure: that's deliberate. When the SW calls this inside
// event.waitUntil(), a rejection tells the browser "not done, retry later"
// and it schedules another sync with exponential backoff.
export async function syncPendingNotes() {
  const pending = (await getAllNotes()).filter((n) => n.pendingSync);
  if (pending.length === 0) return { synced: 0 };

  const res = await fetch(API_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes: pending })
  });
  if (!res.ok) throw new Error(`sync failed with status ${res.status}`);

  const data = await res.json();
  await clearSyncFlags(data.synced ?? pending.map((n) => n.id)); // ← Chapter 6's loose end, tied
  return { synced: pending.length };
}

// Page-side trigger. Preferred path: hand the browser a Sync Manager sticky
// note ("knock until it opens"). Fallback (dev with no SW, Safari/Firefox):
// one direct attempt. Last resort: note stays pending until a later sync.
export async function requestNotesSync() {
  if (typeof window !== 'undefined' && 'SyncManager' in window && 'serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration?.sync) {
        await registration.sync.register(SYNC_TAG);
        return { via: 'sync-manager' };
      }
    } catch {
      // fall through to the direct attempt
    }
  }
  try {
    return { ...(await syncPendingNotes()), via: 'direct' };
  } catch {
    return { via: 'none' }; // still flagged; will flush when possible
  }
}
