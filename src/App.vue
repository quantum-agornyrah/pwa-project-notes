<script setup>
import { ref, computed, onMounted } from 'vue'
import { useTheme } from 'vuetify'
import { createNote, getAllNotes, saveNote, deleteNote } from './db/notes'
import NoteEditor from './components/NoteEditor.vue'
import UpdatePrompt from './components/UpdatePrompt.vue'

const theme = useTheme()

const notes = ref([])
const search = ref('')
const editorOpen = ref(false)
const activeNote = ref(null)
const isNew = ref(false)

onMounted(async () => {
  try {
    notes.value = await getAllNotes()
  } catch (err) {
    console.error('Failed to load notes', err)
  }
})

const filteredNotes = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return notes.value
  return notes.value.filter((n) =>
    `${n.title}\n${n.content}`.toLowerCase().includes(q)
  )
})

function formatDate(ts) {
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(ts)
}

function excerpt(content) {
  const text = content.replace(/\s+/g, ' ').trim()
  return text.length > 160 ? `${text.slice(0, 160)}…` : text
}

function toggleTheme() {
  theme.global.name.value = theme.global.current.value.dark ? 'light' : 'dark'
}

function newNote() {
  activeNote.value = createNote()
  isNew.value = true
  editorOpen.value = true
}

function editNote(note) {
  activeNote.value = note
  isNew.value = false
  editorOpen.value = true
}

async function refresh() {
  notes.value = await getAllNotes()
}

async function onSave({ title, content }) {
  if (!title.trim() && !content.trim()) {
    // Nothing to keep — drop empty notes.
    if (!isNew.value && notes.value.some((n) => n.id === activeNote.value.id)) {
      await deleteNote(activeNote.value.id)
    }
    await refresh()
    return
  }
  await saveNote({ ...activeNote.value, title, content })
  await refresh()
}

async function onDelete() {
  if (activeNote.value?.id) {
    await deleteNote(activeNote.value.id)
    await refresh()
  }
  editorOpen.value = false
}
</script>

<template>
  <v-app>
    <v-app-bar density="comfortable" elevation="0" color="surface">
      <v-app-bar-title class="text-h6 font-weight-bold">
        <v-icon icon="mdi-note-edit-outline" color="primary" class="mr-2" />
        Notes
      </v-app-bar-title>

      <v-text-field
        v-model="search"
        append-inner-icon="mdi-magnify"
        placeholder="Search notes"
        variant="solo-filled"
        density="compact"
        single-line
        hide-details
        flat
        rounded
        max-width="320"
        class="mr-2 d-none d-sm-flex"
      />

      <v-btn
        icon
        variant="text"
        :icon="theme.global.current.value.dark ? 'mdi-weather-sunny' : 'mdi-weather-night'"
        :aria-label="theme.global.current.value.dark ? 'Switch to light mode' : 'Switch to dark mode'"
        @click="toggleTheme"
      />
    </v-app-bar>

    <v-main>
      <v-container fluid class="pa-4">
        <!-- Mobile search -->
        <v-text-field
          v-model="search"
          append-inner-icon="mdi-magnify"
          placeholder="Search notes"
          variant="solo-filled"
          density="compact"
          single-line
          hide-details
          flat
          rounded
          class="mb-4 d-sm-none"
        />

        <v-row dense>
          <v-col
            v-for="note in filteredNotes"
            :key="note.id"
            cols="12"
            sm="6"
            md="4"
            lg="3"
          >
            <v-card
              variant="flat"
              class="pa-2 h-100"
              rounded="lg"
              prepend-icon="mdi-note-text-outline"
              :title="note.title || 'Untitled'"
              :subtitle="formatDate(note.updatedAt)"
              @click="editNote(note)"
              style="cursor: pointer"
            >
              <v-card-text class="text-body-2 text-medium-emphasis pt-1" style="white-space: pre-wrap">
                {{ excerpt(note.content) || 'No additional text' }}
              </v-card-text>
            </v-card>
          </v-col>
        </v-row>

        <v-card
          v-if="!filteredNotes.length"
          variant="text"
          class="text-center pa-12 text-medium-emphasis"
        >
          <v-icon icon="mdi-note-plus-outline" size="64" class="mb-4" />
          <div class="text-h6">
            {{ search ? 'No notes match your search' : 'No notes yet' }}
          </div>
          <div v-if="!search" class="text-body-2 mt-1">
            Tap the + button to create your first note.
          </div>
        </v-card>
      </v-container>

      <v-btn
        icon="mdi-plus"
        color="primary"
        size="large"
        rounded
        fixed
        location="bottom right"
        class="ma-4"
        elevation="4"
        aria-label="New note"
        @click="newNote"
      />
    </v-main>

    <NoteEditor
      v-model="editorOpen"
      :note="activeNote"
      :is-new="isNew"
      @save="onSave"
      @delete="onDelete"
    />

    <UpdatePrompt />
  </v-app>
</template>
