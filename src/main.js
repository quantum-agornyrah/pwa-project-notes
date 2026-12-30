import { createApp } from 'vue';
import App from './App.vue';
import vuetify from './plugins/vuetify';
import { registerSW } from 'virtual:pwa-register';
import { reportError } from './error-hub';
import './styles.css';

const app = createApp(App);

// Chapter 8: nothing fails silently anymore. Vue catches component errors
// itself and hands them here; unhandledrejection catches the async ones
// (fetched never awaited, db calls without try/catch, ...).
app.config.errorHandler = (err, _instance, info) =>
  reportError(`Vue error (${info})`, err);
window.addEventListener('unhandledrejection', (event) =>
  reportError('Unhandled promise', event.reason)
);

// Register the service worker; expose the update callback on window
// so UpdatePrompt.vue can trigger it.
window.__updatePwa = registerSW({
  onNeedRefresh() {
    window.dispatchEvent(new Event('pwa-update-available'));
  },
  onOfflineReady() {
    // Chapter 8: the precache finished — tell the user, don't just log it.
    window.dispatchEvent(new Event('pwa-offline-ready'));
  }
});

app.use(vuetify).mount('#app');
