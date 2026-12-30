<template>
  <v-dialog
    :model-value="modelValue"
    max-width="640"
    scrollable
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <v-card rounded="lg">
      <v-card-title class="d-flex align-center pa-4 pb-3">
        <v-icon icon="mdi-heart-pulse" color="primary" class="mr-2" />
        <span class="font-weight-semibold">PWA internals</span>
        <v-chip v-if="dev" class="ml-2" size="x-small" label color="warning" variant="tonal">
          dev
        </v-chip>
        <v-spacer />
        <v-btn
          icon="mdi-refresh"
          variant="text"
          size="small"
          aria-label="Re-read internals"
          @click="load"
        />
        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          aria-label="Close"
          @click="$emit('update:modelValue', false)"
        />
      </v-card-title>
      <v-divider />

      <v-card-text class="pa-4" style="min-height: 260px">
        <v-skeleton-loader v-if="loading" type="list-item-three-line, list-item-three-line" boilerplate>
          <div style="height: 320px"></div>
        </v-skeleton-loader>

        <template v-else>
          <!-- Service worker lifecycle -->
          <div class="text-overline text-medium-emphasis mb-1">Service worker</div>
          <div class="d-flex align-center flex-wrap mb-1">
            <v-chip :color="stateColor" size="small" label variant="tonal" class="mr-2">
              {{ info.sw.state }}
            </v-chip>
            <span class="text-caption text-medium-emphasis">{{ info.sw.note }}</span>
          </div>
          <Row v-if="info.sw.scriptURL" label="script" :value="shortUrl(info.sw.scriptURL)" />
          <Row label="scope" :value="info.sw.scope || '—'" />
          <Row label="controlling this tab" :value="info.sw.controlling ? 'yes' : 'no'" />

          <!-- Cache storage -->
          <div class="text-overline text-medium-emphasis mt-4 mb-1">
            Cache storage ({{ info.caches.length }} {{ info.caches.length === 1 ? 'cache' : 'caches' }})
          </div>
          <div v-if="info.caches.length === 0" class="text-caption text-medium-emphasis mb-2">
            Empty — the dev service worker does not precache. Run build + preview to see Workbox caches.
          </div>
          <Row
            v-for="c in info.caches"
            :key="c.name"
            :label="prettyCacheName(c.name)"
            :value="`${c.entries} ${c.entries === 1 ? 'entry' : 'entries'}`"
            mono
          />

          <!-- Manifest -->
          <div class="text-overline text-medium-emphasis mt-4 mb-1">Manifest</div>
          <template v-if="info.manifest">
            <Row label="name" :value="info.manifest.name || '—'" />
            <Row label="display" :value="info.manifest.display || '—'" />
            <Row label="start_url" :value="info.manifest.start_url || '—'" />
            <Row label="icons" :value="String((info.manifest.icons || []).length)" />
          </template>
          <div v-else class="text-caption text-medium-emphasis mb-2">
            No &lt;link rel="manifest"&gt; found — or it failed to fetch.
          </div>

          <!-- Storage: the lifeblood of a local-first app -->
          <div class="text-overline text-medium-emphasis mt-4 mb-1">Storage &amp; build</div>
          <template v-if="storage">
            <Row label="used / quota" :value="`${storage.used} of ${storage.quota} (${storage.percent})`" />
            <Row label="persistence">
              <span class="d-flex align-center">
                <v-chip :color="storage.persisted ? 'success' : 'warning'" size="x-small" label variant="tonal">
                  {{ storage.persisted ? 'best-effort protected' : 'evictable' }}
                </v-chip>
                <v-btn
                  v-if="!storage.persisted"
                  variant="text"
                  size="x-small"
                  class="ml-2"
                  @click="requestPersist"
                >
                  Request persistence
                </v-btn>
              </span>
            </Row>
            <div v-if="storage.note" class="text-caption text-medium-emphasis">{{ storage.note }}</div>
          </template>
          <div v-else class="text-caption text-medium-emphasis mb-2">
            Storage Estimation API unavailable in this browser.
          </div>
          <Row label="app version" :value="appVersion" />

          <!-- Capability + permission matrix -->
          <div class="text-overline text-medium-emphasis mt-4 mb-1">Chapter readiness</div>
          <Row v-for="f in info.features" :key="f.label" :label="f.label">
            <v-chip
              :color="f.ok ? 'success' : 'error'"
              size="x-small"
              label
              variant="tonal"
              :prepend-icon="f.ok ? 'mdi-check' : 'mdi-close'"
            >
              {{ f.ok ? 'supported' : 'unavailable' }}
            </v-chip>
          </Row>
          <Row v-if="info.pushPermission" label="notification permission" :value="info.pushPermission" />
        </template>
      </v-card-text>

      <v-divider />
      <v-card-actions class="pa-3">
        <v-spacer />
        <v-btn variant="text" @click="$emit('update:modelValue', false)">Close</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup>
import { ref, computed, watch, h } from 'vue';

const props = defineProps({ modelValue: Boolean });
const emit = defineEmits(['update:modelValue']);

watch(
  () => props.modelValue,
  (open) => open && load()
);

const dev = import.meta.env.DEV;
const loading = ref(false);

// Vite's `define` replaces bare identifiers in script scope — templates
// compile to _ctx lookups, so we bridge them through a const.
const appVersion = `v${__APP_VERSION__} · built ${new Date(__BUILD_DATE__).toLocaleString()}`;

const storage = ref(null);

function fmtBytes(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} KB`;
  return `${n} B`;
}

async function loadStorage() {
  if (!navigator.storage?.estimate) return null;
  const est = await navigator.storage.estimate();
  const used = est.usage ?? 0;
  const quota = est.quota ?? 0;
  return {
    used: fmtBytes(used),
    quota: fmtBytes(quota),
    percent: quota ? `${((used / quota) * 100).toFixed(2)}%` : '—',
    persisted: (await navigator.storage.persisted?.()) ?? false,
    note: ''
  };
}

async function requestPersist() {
  // The browser is the authority — it can refuse (or grant silently).
  const ok = await navigator.storage.persist();
  if (storage.value) {
    storage.value.persisted = ok;
    storage.value.note = ok
      ? 'granted — data survives aggressive storage pressure'
      : 'denied — browser policy decides; usually granted after engagement';
  }
}

// Tiny local component for label/value rows (render function keeps this file self-contained).
const Row = {
  props: { label: String, value: String, mono: Boolean },
  setup: (p) => () =>
    h('div', { class: 'd-flex align-center py-1' }, [
      h('span', { class: 'text-caption text-medium-emphasis', style: 'min-width: 190px' }, p.label),
      h('span', { class: p.mono ? 'text-caption font-weight-medium' : 'text-body-2' }, p.value ?? '')
    ])
};

const info = ref({
  sw: { state: '—', note: '', scriptURL: '', scope: '', controlling: false },
  caches: [],
  manifest: null,
  features: [],
  pushPermission: ''
});

const stateColor = computed(() =>
  info.value.sw.state.includes('waiting')
    ? 'warning'
    : info.value.sw.state.includes('controlling') || info.value.sw.state.includes('activated')
      ? 'success'
      : info.value.sw.state === 'not registered'
        ? 'error'
        : 'info'
);

function shortUrl(u) {
  try {
    return new URL(u).pathname;
  } catch {
    return u;
  }
}

function prettyCacheName(name) {
  return name
    .replace(/^workbox-/, '')
    .replace(/-v\d+-https?:\/\//, ' (v2) ← ')
    .replace(/-https?:\/\//, ' ← ');
}

async function load() {
  loading.value = true;
  try {
    // --- Service worker lifecycle ---
    const reg = await navigator.serviceWorker?.getRegistration();
    const sw = { state: 'not registered', note: '', scriptURL: '', scope: '', controlling: false };
    if (reg) {
      sw.scriptURL = reg.active?.scriptURL || reg.waiting?.scriptURL || reg.installing?.scriptURL || '';
      sw.scope = reg.scope;
      sw.controlling = Boolean(navigator.serviceWorker.controller);
      if (reg.installing) {
        sw.state = 'installing';
        sw.note = 'photocopying the app shell right now';
      } else if (reg.waiting) {
        sw.state = 'waiting';
        sw.note = 'new version held back — prompt flow (registerType: "prompt")';
      } else if (reg.active) {
        sw.state = sw.controlling ? 'activated & controlling' : 'activated, not controlling';
        sw.note = sw.controlling
          ? 'this is the good state'
          : 'hard-reload to hand it control (first-load behavior)';
      }
    }

    // --- Cache storage contents ---
    const names = await caches.keys();
    const cachesInfo = await Promise.all(
      names.map(async (name) => ({
        name,
        entries: (await (await caches.open(name)).keys()).length
      }))
    );

    // --- Manifest as the browser sees it ---
    let manifest = null;
    const link = document.querySelector('link[rel="manifest"]');
    if (link?.href) {
      try {
        manifest = await (await fetch(link.href)).json();
      } catch {
        manifest = null;
      }
    }

    // --- What each upcoming chapter needs ---
    const features = [
      { label: 'Chapter 6 · background sync', ok: 'SyncManager' in window },
      { label: 'Chapter 7 · periodic background sync', ok: 'PeriodicSyncManager' in window },
      { label: 'Chapter 8 · push notifications', ok: 'PushManager' in window }
    ];

    storage.value = await loadStorage();
    info.value = {
      sw,
      caches: cachesInfo,
      manifest,
      features,
      pushPermission: 'Notification' in window ? Notification.permission : 'unsupported'
    };
  } finally {
    loading.value = false;
  }
}

defineExpose({ load });
</script>
