// Local E2E server: static files + the real Pages Function on an in-memory SQLite. Used by tests only.
import http from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { DatabaseSync } from 'node:sqlite';
import { onRequest } from '../functions/api/[[path]].js';
const sqlite = new DatabaseSync(':memory:'); sqlite.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const stmt = (sql, a = []) => ({ bind: (...x) => stmt(sql, x), async all() { return { results: sqlite.prepare(sql).all(...a) }; }, async first() { return sqlite.prepare(sql).get(...a) ?? null; }, async run() { const r = sqlite.prepare(sql).run(...a); return { meta: { last_row_id: Number(r.lastInsertRowid) } }; } });
const blobs = new Map();
const env = { ADMIN_PASSWORD: 'pw', SESSION_SECRET: 's'.repeat(64), DB: { prepare: (s) => stmt(s), async batch(l) { for (const s of l) await s.run(); } }, IMAGES: { async put(k, b, o) { blobs.set(k, { body: b, httpMetadata: o.httpMetadata }); }, async get(k) { return blobs.get(k) || null; } } };
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c); const body = Buffer.concat(chunks);
  const u = new URL(req.url, 'http://localhost:8788');
  if (u.pathname.startsWith('/api/')) {
    const r = await onRequest({ env, request: new Request(u, { method: req.method, headers: { ...req.headers, cookie: req.headers.cookie || '' }, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }) });
    const h = {}; r.headers.forEach((v, k) => (h[k] = v)); if (h['set-cookie']) h['set-cookie'] = h['set-cookie'].replace('; Secure', ''); res.writeHead(r.status, h); return res.end(Buffer.from(await r.arrayBuffer()));
  }
  let f = 'public' + (u.pathname === '/' ? '/index.html' : u.pathname); f = new URL('../' + f, import.meta.url);
  if (!existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[f.pathname.split('.').pop()] || 'text/plain' }); res.end(readFileSync(f));
}).listen(8788, () => console.log('ready'));
