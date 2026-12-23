import { createApp } from 'vue';
import App from './App.vue';
import vuetify from './plugins/vuetify';
import { registerSW } from 'virtual:pwa-register';
import './styles.css';

// Register the service worker; expose the update callback on window
// so UpdatePrompt.vue can trigger it.
window.__updatePwa = registerSW({
  onNeedRefresh() {
    window.dispatchEvent(new Event('pwa-update-available'));
  },
  onOfflineReady() {
    console.log('App ready for offline use.');
  }
});

createApp(App).use(vuetify).mount('#app');
