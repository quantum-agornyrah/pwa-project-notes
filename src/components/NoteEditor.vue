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

        <!-- Live tag preview, parsed from #hashtags in the body -->
        <div v-if="draftTags.length" class="d-flex flex-wrap align-center mt-3">
          <span class="text-caption text-medium-emphasis mr-2">Tags:</span>
          <v-chip
            v-for="t in draftTags"
            :key="t"
            size="x-small"
            label
            variant="tonal"
            rounded="pill"
            class="mr-1 mb-1"
          >
            #{{ t }}
          </v-chip>
        </div>

        <!-- Color picker -->
        <div class="d-flex align-center flex-wrap mt-3">
          <span class="text-caption text-medium-emphasis mr-2">Color:</span>
          <button
            v-for="c in COLORS"
            :key="c.key"
            type="button"
            class="swatch mr-2"
            :class="{ 'swatch--selected': draft.color === c.key, 'swatch--default': !c.hex }"
            :style="c.hex ? { background: c.hex } : undefined"
            :aria-label="`Color: ${c.label}`"
            :aria-pressed="draft.color === c.key"
            @click="draft.color = c.key"
          />
        </div>
      </v-card-text>

      <v-divider />
      <v-card-actions class="pa-3">
        <div class="d-flex align-center text-caption text-medium-emphasis" style="min-width: 86px">
          <template v-if="saveStatus === 'saving'">
            <v-icon icon="mdi-progress-clock" size="x-small" class="mr-1" /> Saving…
          </template>
          <template v-else-if="saveStatus === 'saved'">
            <v-icon icon="mdi-check-circle-outline" size="x-small" color="success" class="mr-1" /> Saved
          </template>
          <template v-else-if="saveStatus === 'unsaved'">
            <v-icon icon="mdi-circle-outline" size="x-small" class="mr-1" /> Unsaved
          </template>
        </div>
        <div class="text-caption text-medium-emphasis mr-3 d-none d-sm-flex align-center">
          <kbd>Ctrl</kbd>+<kbd>S</kbd> to save
        </div>
        <v-spacer />
        <v-btn variant="text" @click="show = false">Done</v-btn>
        <v-btn
          color="primary"
          variant="flat"
          prepend-icon="mdi-check"
          :disabled="!canSave"
          @click="commit(true)"
        >
          Save
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { reactive, ref, computed, watch, nextTick, onUnmounted } from 'vue';
import { extractTags } from '../db/notes';

const props = defineProps({ modelValue: Boolean, note: Object });
const emit = defineEmits(['update:modelValue', 'save']);

const show = computed({
  get: () => props.modelValue,
  set: (v) => {
    if (!v && dirty.value) commit(); // Escape / backdrop / close all flush pending edits
    emit('update:modelValue', v);
  }
});

// Swatch hexes for the picker; card backgrounds come from CSS classes (theme-aware).
const COLORS = [
  { key: '', label: 'Default', hex: '' },
  { key: 'red', label: 'Red', hex: '#ef9a9a' },
  { key: 'orange', label: 'Orange', hex: '#ffab70' },
  { key: 'yellow', label: 'Yellow', hex: '#fdd663' },
  { key: 'green', label: 'Green', hex: '#81c995' },
  { key: 'teal', label: 'Teal', hex: '#66c6bb' },
  { key: 'blue', label: 'Blue', hex: '#8ab4f8' },
  { key: 'purple', label: 'Purple', hex: '#b39ddb' },
  { key: 'pink', label: 'Pink', hex: '#f48fb1' }
];

const draft = reactive({ id: null, title: '', body: '', pinned: false, color: '' });
const titleEl = ref();
const dirty = ref(false);
const saveStatus = ref('idle'); // idle | unsaved | saving | saved
let timer = null;

const draftTags = computed(() => extractTags(draft.body));
const isEdit = computed(() => Boolean(draft.id));
const canSave = computed(() => Boolean(draft.title.trim() || draft.body.trim()));

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      draft.id = props.note?.id ?? null;
      draft.title = props.note?.title ?? '';
      draft.body = props.note?.body ?? '';
      draft.pinned = props.note?.pinned ?? false;
      draft.color = props.note?.color ?? '';
      dirty.value = false;
      saveStatus.value = 'idle';
      clearTimeout(timer);
      await nextTick();
      if (!draft.id) titleEl.value?.focus(); // fresh note → straight to typing
    }
  }
);

// Auto-save: wait until typing stops for 600ms, then commit.
watch(
  () => [draft.title, draft.body, draft.color],
  () => {
    dirty.value = true;
    saveStatus.value = 'unsaved';
    clearTimeout(timer);
    timer = setTimeout(() => commit(), 600);
  }
);

onUnmounted(() => clearTimeout(timer));

function commit(force = false) {
  clearTimeout(timer);
  if ((!dirty.value && !force) || !canSave.value) return;
  dirty.value = false;
  if (!draft.id) draft.id = crypto.randomUUID(); // lazily mint an id so re-saves upsert
  saveStatus.value = 'saving';
  emit('save', {
    id: draft.id,
    title: draft.title.trim(),
    body: draft.body.trim(),
    color: draft.color,
    pinned: draft.pinned,
    onSaved: () => (saveStatus.value = 'saved')
  });
}

function onKeydown(e) {
  const key = e.key?.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && (key === 's' || key === 'enter')) {
    e.preventDefault();
    commit(true);
  }
}
</script>
