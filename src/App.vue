<template>
  <v-app>
    <v-app-bar color="primary" flat>
      <v-app-bar-title>Notes</v-app-bar-title>
      <v-chip v-if="!online" class="mr-4" color="warning" size="small" label>
        Offline
      </v-chip>
    </v-app-bar>

    <v-main>
      <v-container>
        <v-progress-linear v-if="loading" indeterminate color="primary" />

        <v-empty-state
          v-else-if="notes.length === 0"
          icon="mdi-note-plus-outline"
          headline="No notes yet"
          text="Tap the + button to create your first note. Everything works offline."
        />

        <v-row v-else>
          <v-col v-for="note in notes" :key="note.id" cols="12" sm="6" md="4">
            <v-card elevation="2" @click="openEditor(note)">
              <v-card-title class="d-flex align-center">
                <span class="text-truncate">{{ note.title || 'Untitled' }}</span>
                <v-icon
                  v-if="note.pendingSync"
                  icon="mdi-cloud-upload-outline"
                  size="small"
                  color="warning"
                  class="ml-2"
                  title="Pending sync"
                />
              </v-card-title>
              <v-card-text class="text-medium-emphasis">
                {{ note.body || 'No content' }}
              </v-card-text>
              <v-card-actions>
                <span class="text-caption text-medium-emphasis">
                  {{ formatDate(note.updatedAt) }}
                </span>
                <v-spacer />
                <v-btn
                  icon="mdi-delete-outline"
                  size="small"
                  variant="text"
                  @click.stop="remove(note.id)"
                />
              </v-card-actions>
            </v-card>
          </v-col>
        </v-row>
      </v-container>
    </v-main>

    <v-btn
      icon="mdi-plus"
      color="primary"
      size="large"
      location="bottom right"
      position="fixed"
      class="ma-6"
      @click="openEditor(null)"
    />

    <NoteEditor
      v-model="editorOpen"
      :note="selectedNote"
      @save="save"
    />
    <UpdatePrompt />
  </v-app>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import NoteEditor from './components/NoteEditor.vue';
import UpdatePrompt from './components/UpdatePrompt.vue';
import { getAllNotes, saveNote, deleteNote } from './db/notes';

const notes = ref([]);
const loading = ref(true);
const editorOpen = ref(false);
const selectedNote = ref(null);
const online = ref(navigator.onLine);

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

async function remove(id) {
  await deleteNote(id);
  await refresh();
}

function formatDate(ts) {
  return new Date(ts).toLocaleString(undefined, {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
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
