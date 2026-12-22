<template>
  <v-snackbar v-model="visible" :timeout="-1" location="bottom" color="primary">
    A new version is available.
    <template #actions>
      <v-btn variant="text" @click="visible = false">Later</v-btn>
      <v-btn variant="text" @click="refresh">Refresh</v-btn>
    </template>
  </v-snackbar>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';

const visible = ref(false);
const onUpdate = () => (visible.value = true);

onMounted(() => window.addEventListener('pwa-update-available', onUpdate));
onUnmounted(() => window.removeEventListener('pwa-update-available', onUpdate));

function refresh() {
  window.__updatePwa?.(true); // true = reload once the new SW takes control
}
</script>
