<template>
  <v-app>
    <v-app-bar flat color="background" extension-height="76">
      <template #prepend>
        <v-icon icon="mdi-note-edit-outline" color="primary" size="28" class="ml-3 mr-2" />
      </template>
      <v-app-bar-title class="font-weight-bold">Notes</v-app-bar-title>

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
        v-if="!loading && notes.length"
        class="mr-2"
        color="secondary"
        variant="tonal"
        size="small"
        label
      >
        {{ notes.length }} {{ notes.length === 1 ? 'note' : 'notes' }}
      </v-chip>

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

        <!-- First run -->
        <v-empty-state
          v-else-if="notes.length === 0"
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
          v-else-if="visibleNotes.length === 0"
          icon="mdi-magnify"
          color="secondary"
          :headline="`No notes match “${search.trim()}”`"
          text="Try a different keyword, or clear the search to see everything."
        >
          <template #actions>
            <v-btn variant="text" prepend-icon="mdi-close" @click="search = ''">
              Clear search
            </v-btn>
          </template>
        </v-empty-state>

        <!-- Notes -->
        <div v-else class="masonry">
          <v-card
            v-for="note in visibleNotes"
            :key="note.id"
            rounded="lg"
            border
            flat
            :class="['note-card', { 'note-card--pinned': note.pinned }]"
            @click="openEditor(note)"
          >
            <v-card-item>
              <v-card-title class="text-subtitle-1 font-weight-semibold text-truncate">
                {{ note.title || 'Untitled' }}
              </v-card-title>
            </v-card-item>

            <v-card-text v-if="note.body" class="note-body text-medium-emphasis pt-0">
              {{ note.body }}
            </v-card-text>

            <v-card-actions class="px-3 pb-2">
              <v-icon
                v-if="note.pendingSync"
                icon="mdi-cloud-upload-outline"
                size="x-small"
                color="warning"
                class="mr-1"
                title="Pending sync"
              />
              <span class="text-caption text-medium-emphasis" :title="fullDate(note.updatedAt)">
                {{ timeAgo(note.updatedAt) }}
              </span>
              <v-spacer />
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
                aria-label="Delete note"
                @click.stop="remove(note)"
              >
                <v-icon icon="mdi-delete-outline" size="small" />
              </v-btn>
            </v-card-actions>
          </v-card>
        </div>
      </v-container>
    </v-main>

    <v-btn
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
      Note deleted
      <template #actions>
        <v-btn color="primary" variant="text" @click="undoDelete">Undo</v-btn>
      </template>
    </v-snackbar>

    <NoteEditor v-model="editorOpen" :note="selectedNote" @save="save" />
    <UpdatePrompt />
  </v-app>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useTheme } from 'vuetify';
import NoteEditor from './components/NoteEditor.vue';
import UpdatePrompt from './components/UpdatePrompt.vue';
import {
  getAllNotes,
  saveNote,
  deleteNote,
  togglePin as dbTogglePin,
  restoreNote
} from './db/notes';

const theme = useTheme();

const notes = ref([]);
const loading = ref(true);
const editorOpen = ref(false);
const selectedNote = ref(null);
const online = ref(navigator.onLine);
const search = ref('');
const snack = ref(false);
const isDark = ref(theme.current.value === 'dark');
let lastDeleted = null;

const pendingCount = computed(() => notes.value.filter((n) => n.pendingSync).length);

const visibleNotes = computed(() => {
  const q = search.value.trim().toLowerCase();
  return notes.value
    .filter(
      (n) =>
        !q ||
        (n.title || '').toLowerCase().includes(q) ||
        (n.body || '').toLowerCase().includes(q)
    )
    .sort(
      (a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt
    );
});

async function refresh() {
  notes.value = await getAllNotes();
}

function openEditor(note) {
  selectedNote.value = note;
  editorOpen.value = true;
}

async function save(note) {
  await saveNote(note); // IndexedDB first — network never on the critical path
  await refresh();
}

async function togglePin(note) {
  await dbTogglePin(note.id);
  await refresh();
}

async function remove(note) {
  lastDeleted = note;
  await deleteNote(note.id);
  notes.value = notes.value.filter((n) => n.id !== note.id); // optimistic
  snack.value = true;
}

async function undoDelete() {
  if (lastDeleted) {
    await restoreNote(lastDeleted);
    lastDeleted = null;
    await refresh();
  }
  snack.value = false;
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

onMounted(async () => {
  window.addEventListener('online', setOnline);
  window.addEventListener('offline', setOffline);
  await refresh();
  loading.value = false;
});

onUnmounted(() => {
  window.removeEventListener('online', setOnline);
  window.removeEventListener('offline', setOffline);
});
</script>
