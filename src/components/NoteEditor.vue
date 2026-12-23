<template>
  <v-dialog
    v-model="show"
    :fullscreen="$vuetify.display.xs"
    max-width="640"
    persistent
    scrollable
  >
    <v-card rounded="lg" @keydown="onKeydown">
      <v-card-title class="d-flex align-center pa-4 pb-3">
        <v-icon
          :icon="isEdit ? 'mdi-pencil-outline' : 'mdi-plus-circle-outline'"
          color="primary"
          class="mr-2"
        />
        <span class="font-weight-semibold">{{ isEdit ? 'Edit note' : 'New note' }}</span>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          aria-label="Close"
          @click="show = false"
        />
      </v-card-title>
      <v-divider />

      <v-card-text class="pa-4">
        <v-text-field
          ref="titleEl"
          v-model="draft.title"
          label="Title"
          variant="outlined"
          hide-details
          class="mb-3"
          @keydown="onKeydown"
        />
        <v-textarea
          v-model="draft.body"
          label="Note"
          variant="outlined"
          rows="4"
          auto-grow
          hide-details
          @keydown="onKeydown"
        />
        <div class="text-caption text-medium-emphasis mt-3 d-none d-sm-flex align-center">
          <kbd>Ctrl</kbd>+<kbd>S</kbd> or <kbd>Ctrl</kbd>+<kbd>Enter</kbd> to save
        </div>
      </v-card-text>

      <v-divider />
      <v-card-actions class="pa-3">
        <v-spacer />
        <v-btn variant="text" @click="show = false">Cancel</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          prepend-icon="mdi-check"
          :disabled="!canSave"
          @click="save"
        >
          Save
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { reactive, ref, computed, watch, nextTick } from 'vue';

const props = defineProps({ modelValue: Boolean, note: Object });
const emit = defineEmits(['update:modelValue', 'save']);

const show = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
});

const draft = reactive({ id: null, title: '', body: '', pinned: false });
const titleEl = ref();

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      draft.id = props.note?.id ?? null;
      draft.title = props.note?.title ?? '';
      draft.body = props.note?.body ?? '';
      draft.pinned = props.note?.pinned ?? false;
      await nextTick();
      if (!draft.id) titleEl.value?.focus(); // fresh note → straight to typing
    }
  }
);

const isEdit = computed(() => Boolean(draft.id));
const canSave = computed(() => Boolean(draft.title.trim() || draft.body.trim()));

function onKeydown(e) {
  const key = e.key?.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (key === 's' || key === 'enter')) {
    e.preventDefault();
    if (canSave.value) save();
  }
}

function save() {
  emit('save', {
    id: draft.id,
    title: draft.title.trim(),
    body: draft.body.trim(),
    pinned: draft.pinned
  });
  show.value = false;
}
</script>
