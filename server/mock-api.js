// Chapter 6 — zero-dependency mock API sink for background sync.
//
//   npm run mock-api                 → normal server on :8787
//   MOCK_FAIL=1 npm run mock-api     → always answers 500 (watch sync retry/backoff)
//
// Vite (dev + preview) proxies /api here, so the app never needs CORS.
import { createServer } from 'node:http';

const PORT = process.env.PORT || 8787;
const FAIL = process.env.MOCK_FAIL === '1';
const notes = new Map();

function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', () => {
    console.log(`[mock-api] ${req.method} ${req.url}${FAIL ? ' → forced 500 (MOCK_FAIL=1)' : ''}`);
    if (FAIL) return json(res, 500, { error: 'simulated failure' });

    if (req.method === 'POST' && req.url === '/api/notes') {
      let payload;
      try {
        payload = JSON.parse(raw || '{}');
      } catch {
        return json(res, 400, { error: 'invalid JSON' });
      }
      const batch = Array.isArray(payload.notes) ? payload.notes : [payload];
      for (const note of batch) notes.set(note.id, note);
      console.log(`[mock-api] stored ${batch.length} note(s); server now holds ${notes.size}`);
      return json(res, 200, { ok: true, synced: batch.map((n) => n.id) });
    }

    if (req.method === 'GET' && req.url === '/api/notes') {
      return json(res, 200, [...notes.values()]);
    }

    json(res, 404, { error: 'not found' });
  });
}).listen(PORT, () => {
  console.log(`[mock-api] listening on http://localhost:${PORT}`);
});
