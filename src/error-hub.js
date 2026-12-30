// Chapter 8: one place every unexpected failure funnels through.
// Two audiences: the console (for you, with full error objects) and the UI
// (for users, as a short human sentence — never stack traces).
// Uses the same event-bus pattern as 'pwa-update-available'.

export function reportError(label, err) {
  console.error(`[${label}]`, err);
  const message = err?.message ? `${label} — ${err.message}` : label;
  window.dispatchEvent(new CustomEvent('app-error', { detail: message }));
}
