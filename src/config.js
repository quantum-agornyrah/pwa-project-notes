// Chapter 8: no magic strings scattered through the app. One config module,
// overridable per environment via .env files (see .env.example).
//
// Note: the SW's NetworkFirst cache route matches pathnames starting with
// '/api/'. If you point VITE_API_URL at a different origin, update that
// matcher in src/sw.js too — config changes have service worker consequences.
export const API_ENDPOINT = import.meta.env.VITE_API_URL ?? '/api/notes';
