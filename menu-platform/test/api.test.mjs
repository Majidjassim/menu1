// Runs the real Pages Function against an in-memory SQLite (D1 shim). No network needed.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { onRequest } from '../functions/api/[[path]].js';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a),
  async all() { return { results: sqlite.prepare(sql).all(...args) }; },
  async first() { return sqlite.prepare(sql).get(...args) ?? null; },
  async run() { const r = sqlite.prepare(sql).run(...args); return { meta: { last_row_id: Number(r.lastInsertRowid) } }; },
});
const blobs = new Map();
const env = {
  ADMIN_PASSWORD: 'test-pass-123', SESSION_SECRET: 'x'.repeat(64),
  DB: { prepare: (s) => stmt(s), async batch(list) { for (const s of list) await s.run(); } },
  IMAGES: { async put(k, b, o) { blobs.set(k, { body: b, httpMetadata: o.httpMetadata }); }, async get(k) { return blobs.get(k) || null; } },
};
const call = (path, { method = 'GET', body, cookie, headers = {} } = {}) =>
  onRequest({ env, request: new Request('https://shop.example' + path, { method, body: body === undefined ? undefined : (body instanceof ArrayBuffer ? body : JSON.stringify(body)), headers: { ...(cookie ? { cookie } : {}), ...headers } }) });
let n = 0; const ok = (m) => console.log('✓', m, ++n);

// public data empty at first
let r = await call('/api/public'); assert.equal(r.status, 200); ok('public endpoint works');

// admin routes locked
assert.equal((await call('/api/admin/all')).status, 401); ok('admin blocked without login');
assert.equal((await call('/api/admin/items', { method: 'POST', body: { nameAr: 'x' } })).status, 401); ok('writes blocked without login');

// wrong password, then right
assert.equal((await call('/api/login', { method: 'POST', body: { password: 'bad' } })).status, 401); ok('wrong password rejected');
r = await call('/api/login', { method: 'POST', body: { password: 'test-pass-123' } });
assert.equal(r.status, 200);
const sc = r.headers.get('set-cookie'); assert.match(sc, /HttpOnly/); assert.match(sc, /Secure/); assert.match(sc, /SameSite=Strict/);
const cookie = sc.split(';')[0]; ok('login sets secure cookie');
assert.equal((await call('/api/admin/all', { cookie: 'adm=1.deadbeef' })).status, 401); ok('forged cookie rejected');

// CRUD
await call('/api/admin/cats', { method: 'POST', cookie, body: { id: 'b', nameAr: 'برجر', nameEn: 'Burgers', emoji: '🍔', show: true } });
await call('/api/admin/items', { method: 'POST', cookie, body: { id: 'i1', cat: 'b', nameAr: 'برجر', nameEn: 'Burger', price: 28, disc: 0, sizes: 'Single:0,Double:10', extras: 'Cheese:3,Bacon:5', avail: true, show: true } });
await call('/api/admin/items', { method: 'POST', cookie, body: { id: 'i2', cat: 'b', nameAr: 'مخفي', nameEn: 'Hidden', price: 5, show: false } });
await call('/api/admin/offers', { method: 'POST', cookie, body: { id: 'o1', nameAr: 'عرض', nameEn: 'Deal', oldPrice: 100, newPrice: 80, end: '2999-01-01', show: true } });
await call('/api/admin/offers', { method: 'POST', cookie, body: { id: 'o2', nameAr: 'منتهي', nameEn: 'Expired', oldPrice: 100, newPrice: 1, end: '2000-01-01', show: true } });
await call('/api/admin/settings', { method: 'PUT', cookie, body: { name: 'Test Resto', wa: '966500000000', evil: 'ignored' } });
let pub = await (await call('/api/public')).json();
assert.equal(pub.items.length, 1); assert.equal(pub.offers.length, 1); assert.equal(pub.settings.name, 'Test Resto'); assert.equal(pub.settings.evil, undefined);
ok('CRUD, hidden items and expired offers filtered, settings whitelist');

// order: server computes the price, ignores client prices
r = await call('/api/orders', { method: 'POST', body: { table: '5', lines: [{ id: 'i1', qty: 2, size: 1, extras: [0, 1], price: 0.01 }, { offer: 'o1', qty: 1 }] } });
let o = await r.json(); assert.equal(r.status, 200);
assert.equal(o.total, 2 * (28 + 10 + 3 + 5) + 80); ok('server-side total correct (' + o.total + ')');
assert.equal((await call('/api/orders', { method: 'POST', body: { lines: [{ id: 'i2', qty: 1 }] } })).status, 400); ok('hidden item cannot be ordered');
assert.equal((await call('/api/orders', { method: 'POST', body: { lines: [{ offer: 'o2', qty: 1 }] } })).status, 400); ok('expired offer cannot be ordered');
assert.equal((await call('/api/orders', { method: 'POST', body: { lines: [] } })).status, 400); ok('empty order rejected');

// admin sees orders and updates status
let all = await (await call('/api/admin/all', { cookie })).json(); assert.equal(all.orders.length, 1);
assert.equal((await call('/api/admin/orders/' + o.no, { method: 'PATCH', cookie, body: { status: 'prep' } })).status, 200);
assert.equal((await call('/api/admin/orders/' + o.no, { method: 'PATCH', cookie, body: { status: 'hack' } })).status, 400); ok('order status workflow');

// cross-origin writes blocked
assert.equal((await call('/api/orders', { method: 'POST', headers: { origin: 'https://evil.example' }, body: { lines: [{ id: 'i1', qty: 1 }] } })).status, 403); ok('cross-origin POST blocked');

// uploads
const png = new Uint8Array([137, 80, 78, 71]).buffer;
r = await call('/api/admin/upload', { method: 'POST', cookie, body: png, headers: { 'content-type': 'image/png' } });
const up = await r.json(); assert.match(up.url, /^\/api\/img\/.+\.png$/);
assert.equal((await call(up.url)).status, 200); ok('image upload + serve');
assert.equal((await call('/api/admin/upload', { method: 'POST', cookie, body: png, headers: { 'content-type': 'text/html' } })).status, 400); ok('non-image upload rejected');

// brute force lock (4 failed already counted as 1; add until locked)
for (let i = 0; i < 5; i++) await call('/api/login', { method: 'POST', body: { password: 'bad' } });
assert.equal((await call('/api/login', { method: 'POST', body: { password: 'test-pass-123' } })).status, 429); ok('login rate-limited after repeated failures');

// delete
await call('/api/admin/items/i1', { method: 'DELETE', cookie });
pub = await (await call('/api/public')).json(); assert.equal(pub.items.length, 0); ok('delete works');
console.log(`\nAll ${n} checks passed`);
