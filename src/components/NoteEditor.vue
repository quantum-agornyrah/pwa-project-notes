<template>
  <v-dialog v-model="show" max-width="560">
    <v-card>
      <v-card-title>{{ isEdit ? 'Edit note' : 'New note' }}</v-card-title>
      <v-card-text>
        <v-text-field v-model="draft.title" label="Title" hide-details class="mb-3" />
        <v-textarea v-model="draft.body" label="Note" rows="6" hide-details />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn text @click="show = false">Cancel</v-btn>
        <v-btn color="primary" :disabled="!draft.title && !draft.body" @click="save">
          Save
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { reactive, computed, watch } from 'vue';

const props = defineProps({ modelValue: Boolean, note: Object });
const emit = defineEmits(['update:modelValue', 'save']);

const show = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
});

const draft = reactive({ id: null, title: '', body: '' });

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      draft.id = props.note?.id ?? null;
      draft.title = props.note?.title ?? '';
      draft.body = props.note?.body ?? '';
    }
  }
);

const isEdit = computed(() => Boolean(draft.id));

function save() {
  emit('save', { id: draft.id, title: draft.title.trim(), body: draft.body.trim() });
  show.value = false;
}
</script>
