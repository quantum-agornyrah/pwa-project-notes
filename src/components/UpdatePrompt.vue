<script setup>
import { useRegisterSW } from 'virtual:pwa-register/vue'

const { needRefresh, updateServiceWorker } = useRegisterSW()

function update() {
  needRefresh.value = false
  updateServiceWorker(true)
}

function dismiss() {
  needRefresh.value = false
}
</script>

<template>
  <v-snackbar
    :model-value="needRefresh"
    timeout="-1"
    location="bottom"
    color="primary"
  >
    A new version of Notes is available.
    <template #actions>
      <v-btn variant="text" @click="update">
        Reload
      </v-btn>
      <v-btn variant="text" @click="dismiss">
        Later
      </v-btn>
    </template>
  </v-snackbar>
</template>
