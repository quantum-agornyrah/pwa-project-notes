<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  note: { type: Object, default: null },
  isNew: { type: Boolean, default: false },
})

const emit = defineEmits(['save', 'delete'])

const open = defineModel({ type: Boolean, default: false })

const title = ref('')
const content = ref('')

watch(
  () => [open.value, props.note],
  () => {
    if (open.value) {
      title.value = props.note?.title ?? ''
      content.value = props.note?.content ?? ''
    }
  },
  { immediate: true }
)

function onSave() {
  emit('save', { title: title.value, content: content.value })
  open.value = false
}

function onDelete() {
  emit('delete')
}
</script>

<template>
  <v-dialog v-model="open" max-width="640" persistent>
    <v-card rounded="lg">
      <v-toolbar density="compact" color="surface" flat>
        <v-toolbar-title>{{ isNew ? 'New note' : 'Edit note' }}</v-toolbar-title>
        <v-spacer />
        <v-btn
          v-if="!isNew"
          icon="mdi-delete-outline"
          variant="text"
          aria-label="Delete note"
          @click="onDelete"
        />
        <v-btn
          icon="mdi-close"
          variant="text"
          aria-label="Close"
          @click="open = false"
        />
      </v-toolbar>

      <v-card-text class="pt-2">
        <v-text-field
          v-model="title"
          label="Title"
          variant="underlined"
          single-line
          hide-details="auto"
          autofocus
          class="mb-2"
        />
        <v-textarea
          v-model="content"
          label="Note"
          variant="underlined"
          rows="8"
          auto-grow
          hide-details="auto"
        />
      </v-card-text>

      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="open = false">Cancel</v-btn>
        <v-btn color="primary" variant="flat" @click="onSave">Save</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
