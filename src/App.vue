<template>
  <v-app>
    <v-app-bar flat color="background" extension-height="76">
      <template #prepend>
        <v-icon
          :icon="view === 'trash' ? 'mdi-delete-outline' : 'mdi-note-edit-outline'"
          color="primary"
          size="28"
          class="ml-3 mr-2"
        />
      </template>
      <v-app-bar-title class="font-weight-bold">
        {{ view === 'trash' ? 'Trash' : 'Notes' }}
      </v-app-bar-title>

      <v-chip
        v-if="!online"
        class="mr-2"
        color="warning"
        variant="tonal"
        size="small"
        label
        prepend-icon="mdi-cloud-off-outline"
      >
        Offline
      </v-chip>
      <v-chip
        v-else-if="pendingCount"
        class="mr-2"
        color="primary"
        variant="tonal"
        size="small"
        label
        prepend-icon="mdi-cloud-upload-outline"
      >
        {{ pendingCount }} pending
      </v-chip>
      <v-chip
        v-if="!loading && view === 'notes'"
        class="mr-2"
        color="secondary"
        variant="tonal"
        size="small"
        label
      >
        {{ activeNotes.length }} {{ activeNotes.length === 1 ? 'note' : 'notes' }}
      </v-chip>

      <v-btn
        v-if="view === 'trash'"
        icon="mdi-arrow-left"
        variant="text"
        size="small"
        aria-label="Back to notes"
        @click="view = 'notes'"
      />
      <v-btn
        v-else
        icon="mdi-delete-outline"
        variant="text"
        size="small"
        aria-label="Open trash"
        @click="view = 'trash'"
      />
      <v-btn
        icon="mdi-heart-pulse"
        variant="text"
        size="small"
        aria-label="PWA internals"
        @click="statusOpen = true"
      />
      <v-btn
        icon
        variant="text"
        size="small"
        :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
        @click="toggleTheme"
      >
        <v-icon :icon="isDark ? 'mdi-weather-sunny' : 'mdi-weather-night'" />
      </v-btn>

      <template #extension>
        <div class="d-flex justify-center w-100 px-2">
          <v-text-field
            v-model="search"
            placeholder="Search notes"
            prepend-inner-icon="mdi-magnify"
            clearable
            hide-details
            density="comfortable"
            variant="outlined"
            rounded="pill"
            single-line
            style="max-width: 720px"
            class="w-100"
          />
        </div>
      </template>
    </v-app-bar>

    <v-main>
      <v-container fluid class="px-4 py-5 mx-auto" style="max-width: 1440px">
        <!-- Loading skeletons -->
        <div v-if="loading" class="masonry">
          <v-card v-for="i in 6" :key="i" class="note-card" rounded="lg" border flat>
            <v-skeleton-loader type="card-heading, article" boilerplate>
              <div style="height: 130px"></div>
            </v-skeleton-loader>
          </v-card>
        </div>

        <!-- Trash header -->
        <div v-else-if="view === 'trash'" class="d-flex align-center mb-4">
          <v-chip size="small" variant="tonal" color="secondary" label>
            {{ trashNotes.length }} in trash
          </v-chip>
          <v-btn
            variant="text"
            color="error"
            prepend-icon="mdi-delete-sweep"
            class="ml-auto"
            :disabled="trashNotes.length === 0"
            @click="confirmEmpty = true"
          >
            Empty trash
          </v-btn>
        </div>

        <!-- Tag filter bar -->
        <v-expand-transition>
          <div v-if="view === 'notes' && activeTag" class="d-flex align-center mb-3">
            <span class="text-caption text-medium-emphasis mr-2">Filtering by tag</span>
            <v-chip
              closable
              color="primary"
              label
              rounded="pill"
              @click:close="activeTag = null"
            >
              #{{ activeTag }}
            </v-chip>
          </div>
        </v-expand-transition>

        <!-- Trash empty -->
        <v-empty-state
          v-if="!loading && view === 'trash' && trashNotes.length === 0"
          icon="mdi-delete-outline"
          color="secondary"
          headline="Trash is empty"
          :text="`Deleted notes stay here for ${TRASH_RETENTION_DAYS} days before being removed automatically.`"
        >
          <template #actions>
            <v-btn variant="text" prepend-icon="mdi-arrow-left" @click="view = 'notes'">
              Back to notes
            </v-btn>
          </template>
        </v-empty-state>

        <!-- First run -->
        <v-empty-state
          v-else-if="!loading && view === 'notes' && activeNotes.length === 0"
          icon="mdi-note-plus-outline"
          color="primary"
          headline="No notes yet"
          text="Tap the + button to create your first note. Everything works offline."
        >
          <template #actions>
            <v-btn
              color="primary"
              variant="flat"
              rounded="pill"
              prepend-icon="mdi-plus"
              @click="openEditor(null)"
            >
              New note
            </v-btn>
          </template>
        </v-empty-state>

        <!-- No search results -->
        <v-empty-state
          v-else-if="!loading && visibleNotes.length === 0"
          icon="mdi-magnify"
          color="secondary"
          :headline="`Nothing matches “${search.trim()}”`"
          text="Try a different keyword, or clear the filters to see everything."
        >
          <template #actions>
            <v-btn
              variant="text"
              prepend-icon="mdi-close"
              @click="search = ''; activeTag = null"
            >
              Clear filters
            </v-btn>
          </template>
        </v-empty-state>

        <!-- Notes -->
        <div v-else-if="!loading" class="masonry">
          <v-card
            v-for="note in visibleNotes"
            :key="note.id"
            rounded="lg"
            border
            flat
            :class="[
              'note-card',
              { 'note-card--pinned': note.pinned && view === 'notes' },
              note.color ? `note-card--${note.color}` : ''
            ]"
            @click="view === 'notes' && openEditor(note)"
          >
            <v-card-item>
              <v-card-title class="text-subtitle-1 font-weight-semibold text-truncate">
                {{ note.title || 'Untitled' }}
              </v-card-title>
            </v-card-item>

            <v-card-text v-if="note.body" class="note-body text-medium-emphasis pt-0">
              {{ note.body }}
            </v-card-text>

            <div v-if="view === 'notes' && note.tags?.length" class="px-4 pb-1 d-flex flex-wrap">
              <v-chip
                v-for="t in note.tags"
                :key="t"
                size="x-small"
                label
                variant="tonal"
                rounded="pill"
                class="tag-chip mr-1 mb-1"
                @click.stop="activeTag = activeTag === t ? null : t"
              >
                #{{ t }}
              </v-chip>
            </div>

            <v-card-actions class="px-3 pb-2">
              <v-icon
                v-if="view === 'notes' && note.pendingSync"
                icon="mdi-cloud-upload-outline"
                size="x-small"
                color="warning"
                class="mr-1"
                title="Pending sync"
              />
              <span
                class="text-caption text-medium-emphasis"
                :title="view === 'notes' ? fullDate(note.updatedAt) : fullDate(note.trashedAt)"
              >
                {{ view === 'notes' ? timeAgo(note.updatedAt) : purgeIn(note.trashedAt) }}
              </span>
              <v-spacer />

              <!-- Notes view actions -->
              <template v-if="view === 'notes'">
                <v-btn
                  icon
                  size="x-small"
                  variant="text"
                  :color="note.pinned ? 'primary' : undefined"
                  :aria-label="note.pinned ? 'Unpin note' : 'Pin note'"
                  @click.stop="togglePin(note)"
                >
                  <v-icon :icon="note.pinned ? 'mdi-pin' : 'mdi-pin-outline'" size="small" />
                </v-btn>
                <v-btn
                  icon
                  size="x-small"
                  variant="text"
                  class="delete-btn"
                  aria-label="Move to trash"
                  @click.stop="remove(note)"
                >
                  <v-icon icon="mdi-delete-outline" size="small" />
                </v-btn>
              </template>

              <!-- Trash view actions -->
              <template v-else>
                <v-btn
                  icon
                  size="x-small"
                  variant="text"
                  color="success"
                  aria-label="Restore note"
                  @click.stop="restore(note)"
                >
                  <v-icon icon="mdi-restore" size="small" />
                </v-btn>
                <v-btn
                  icon
                  size="x-small"
                  variant="text"
                  class="delete-btn"
                  aria-label="Delete forever"
                  @click.stop="deleteForever(note)"
                >
                  <v-icon icon="mdi-delete-alert-outline" size="small" />
                </v-btn>
              </template>
            </v-card-actions>
          </v-card>
        </div>
      </v-container>
    </v-main>

    <v-btn
      v-if="view === 'notes'"
      icon="mdi-plus"
      color="primary"
      size="large"
      location="bottom right"
      position="fixed"
      class="ma-6 fab-btn"
      aria-label="New note"
      elevation="6"
      @click="openEditor(null)"
    />

    <v-snackbar v-model="snack" :timeout="5000" rounded="lg">
      Moved to trash
      <template #actions>
        <v-btn color="primary" variant="text" @click="undoMove">Undo</v-btn>
      </template>
    </v-snackbar>

    <v-snackbar
      v-model="status.show"
      :timeout="status.color === 'error' ? 8000 : 4000"
      :color="status.color"
      rounded="lg"
    >
      {{ status.text }}
    </v-snackbar>

    <!-- Empty trash confirmation -->
    <v-dialog v-model="confirmEmpty" max-width="420">
      <v-card title="Empty trash?" class="rounded-lg">
        <v-card-text>
          {{ trashNotes.length }} {{ trashNotes.length === 1 ? 'note' : 'notes' }} will be
          permanently deleted. This can't be undone.
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="confirmEmpty = false">Cancel</v-btn>
          <v-btn color="error" variant="flat" @click="emptyTrashNow">Empty trash</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <NoteEditor v-model="editorOpen" :note="selectedNote" @save="save" />
    <PwaStatus v-model="statusOpen" />
    <UpdatePrompt />
  </v-app>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, defineAsyncComponent } from 'vue';
import { useTheme } from 'vuetify';
import NoteEditor from './components/NoteEditor.vue';
import UpdatePrompt from './components/UpdatePrompt.vue';
import { reportError } from './error-hub';

// Chapter 8: code-splitting. The diagnostics dialog ships as a separate
// chunk, downloaded only when someone actually opens it.
const PwaStatus = defineAsyncComponent(() => import('./components/PwaStatus.vue'));
import {
  TRASH_RETENTION_DAYS,
  getAllNotes,
  saveNote,
  deleteNote,
  untrashNote,
  deleteForever as dbDeleteForever,
  emptyTrash,
  cleanupTrash,
  togglePin as dbTogglePin
} from './db/notes';
import { requestNotesSync } from './db/sync-core';

const theme = useTheme();

const notes = ref([]);
const loading = ref(true);
const editorOpen = ref(false);
const statusOpen = ref(false);
const selectedNote = ref(null);
const online = ref(navigator.onLine);
const search = ref('');
const activeTag = ref(null);
const view = ref('notes'); // 'notes' | 'trash'
const snack = ref(false);
const confirmEmpty = ref(false);
const status = ref({ show: false, text: '', color: 'primary' });
const isDark = ref(theme.current.value === 'dark');

const pendingCount = computed(() =>
  notes.value.filter((n) => !n.trashed && n.pendingSync).length
);

const activeNotes = computed(() =>
  notes.value
    .filter((n) => !n.trashed)
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt)
);

const trashNotes = computed(() =>
  notes.value.filter((n) => n.trashed).sort((a, b) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0))
);

const visibleNotes = computed(() => {
  const base = view.value === 'notes' ? activeNotes.value : trashNotes.value;
  const q = search.value.trim().toLowerCase();
  return base.filter((n) => {
    if (view.value === 'notes' && activeTag.value && !(n.tags || []).includes(activeTag.value))
      return false;
    if (!q) return true;
    return (
      (n.title || '').toLowerCase().includes(q) || (n.body || '').toLowerCase().includes(q)
    );
  });
});

async function refresh() {
  try {
    notes.value = await getAllNotes();
  } catch (err) {
    // e.g. private-mode browsers that block IndexedDB — the UI must say so
    reportError('Could not load notes (storage blocked?)', err);
  }
}

function openEditor(note) {
  selectedNote.value = note;
  editorOpen.value = true;
}

async function save(note) {
  const { onSaved, ...fields } = note; // editor passes a completion callback for its status chip
  try {
    await saveNote(fields); // IndexedDB first — network never on the critical path
  } catch (err) {
    // Storage quota exceeded, blocked IndexedDB, ... Editor stays open and
    // its status stays "Unsaved" because we never call onSaved.
    return reportError('Save failed', err);
  }
  requestNotesSync(); // hand the browser the "knock until it opens" sticky note
  await refresh();
  onSaved?.();
}

async function togglePin(note) {
  await dbTogglePin(note.id);
  await refresh();
}

async function remove(note) {
  await deleteNote(note.id); // soft delete → trash
  notes.value = notes.value.map((n) =>
    n.id === note.id ? { ...n, trashed: true, trashedAt: Date.now() } : n
  );
  lastDeletedId = note.id;
  snack.value = true;
}

let lastDeletedId = null;

async function undoMove() {
  if (lastDeletedId) {
    await untrashNote(lastDeletedId);
    lastDeletedId = null;
    await refresh();
  }
  snack.value = false;
}

async function restore(note) {
  await untrashNote(note.id);
  await refresh();
}

async function deleteForever(note) {
  notes.value = notes.value.filter((n) => n.id !== note.id); // optimistic
  await dbDeleteForever(note.id);
}

async function emptyTrashNow() {
  confirmEmpty.value = false;
  notes.value = notes.value.filter((n) => !n.trashed); // optimistic
  await emptyTrash();
}

function toggleTheme() {
  isDark.value = !isDark.value;
  theme.name.value = isDark.value ? 'dark' : 'light';
  localStorage.setItem('notes-theme', theme.name.value);
}

function timeAgo(ts) {
  const mins = Math.floor((Date.now() - ts) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function purgeIn(trashedAt) {
  const days = Math.max(1, TRASH_RETENTION_DAYS - Math.floor((Date.now() - (trashedAt ?? Date.now())) / 86_400_000));
  return `Purges in ${days} day${days > 1 ? 's' : ''}`;
}

function fullDate(ts) {
  return new Date(ts).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
}

const setOnline = () => (online.value = true);
const setOffline = () => (online.value = false);

function notify(text, color = 'primary') {
  status.value = { show: true, text, color };
}

// error-hub and main.js announce themselves the same way UpdatePrompt does.
const onAppError = (event) => notify(String(event.detail ?? 'Something went wrong'), 'error');
const onOfflineReady = () => notify('Ready to work offline ✓', 'success');

// Service worker → page messages arrive on navigator.serviceWorker, not window.
const onSwMessage = (event) => {
  if (event.data?.type === 'notes-synced') refresh(); // pending badges can now clear
};

onMounted(async () => {
  window.addEventListener('online', setOnline);
  window.addEventListener('offline', setOffline);
  window.addEventListener('app-error', onAppError);
  window.addEventListener('pwa-offline-ready', onOfflineReady);
  navigator.serviceWorker?.addEventListener('message', onSwMessage);
  await cleanupTrash(); // enforce the 7-day retention on every app start
  await refresh();
  loading.value = false;
});

onUnmounted(() => {
  window.removeEventListener('online', setOnline);
  window.removeEventListener('offline', setOffline);
  window.removeEventListener('app-error', onAppError);
  window.removeEventListener('pwa-offline-ready', onOfflineReady);
  navigator.serviceWorker?.removeEventListener('message', onSwMessage);
});
</script>
