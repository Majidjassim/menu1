// Cloudflare Pages Function: all /api/* routes. Bindings: DB (D1), IMAGES (R2).
// Secrets (env): ADMIN_PASSWORD, SESSION_SECRET. Never hardcode them.
const COLLS = ['cats', 'items', 'offers'];
const STATUSES = ['new', 'prep', 'ready', 'done', 'cancel'];
const enc = new TextEncoder();
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...h } });
const err = (s, m) => json({ error: m }, s);

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
function safeEq(a, b) { let d = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a[i] || 0) ^ (b[i] || 0); return d === 0; }
async function hmac(secret, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
async function makeToken(env) { const exp = Date.now() + 7 * 864e5; return `${exp}.${await hmac(env.SESSION_SECRET, 'admin.' + exp)}`; }
async function isAdmin(req, env) {
  if (!env.SESSION_SECRET) return false;
  const m = (req.headers.get('cookie') || '').match(/(?:^|; )adm=([^;]+)/);
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  return safeEq(enc.encode(sig), enc.encode(await hmac(env.SESSION_SECRET, 'admin.' + exp)));
}
const cookie = (v, age) => `adm=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
const clean = (s, n = 500) => String(s ?? '').slice(0, n);
const num = (v) => { v = Number(v); return Number.isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : 0; };
const parseOpts = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const i = x.lastIndexOf(':'); return i < 0 ? { n: x, p: 0 } : { n: x.slice(0, i).trim(), p: num(x.slice(i + 1)) }; });
const rows = (r) => r.results.map((x) => ({ id: x.id, ...JSON.parse(x.data) }));

async function getSettings(env) {
  const r = await env.DB.prepare('SELECT k,v FROM settings').all();
  return Object.fromEntries(r.results.map((x) => [x.k, x.v]));
}
async function getColl(env, c) { return rows(await env.DB.prepare('SELECT id,data FROM docs WHERE coll=?').bind(c).all()); }

export async function onRequest({ request, env }) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const method = request.method;
  try {
    if (!env.DB) return err(500, 'Database binding DB is missing');
    // CSRF: state-changing requests must come from our own origin
    if (method !== 'GET' && method !== 'HEAD') {
      const o = request.headers.get('origin');
      if (o && new URL(o).host !== url.host) return err(403, 'Bad origin');
    }
    const [a, b, c] = path;

    if (a === 'public' && method === 'GET') {
      const [cats, items, offers, settings] = await Promise.all([getColl(env, 'cats'), getColl(env, 'items'), getColl(env, 'offers'), getSettings(env)]);
      const vis = (x) => x.show !== false;
      const now = new Date().toISOString().slice(0, 10);
      return json({ settings, cats: cats.filter(vis), items: items.filter(vis), offers: offers.filter((o) => vis(o) && (!o.end || o.end >= now)) });
    }

    if (a === 'img' && b && method === 'GET') {
      if (!env.IMAGES) return err(404, 'No storage');
      const o = await env.IMAGES.get(b);
      if (!o) return err(404, 'Not found');
      return new Response(o.body, { headers: { 'content-type': o.httpMetadata?.contentType || 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable' } });
    }

    if (a === 'orders' && method === 'POST') return await createOrder(request, env);

    if (a === 'login' && method === 'POST') {
      if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) return err(500, 'Server secrets are not configured');
      const ip = request.headers.get('cf-connecting-ip') || 'x', now = Date.now();
      await env.DB.prepare('DELETE FROM attempts WHERE ts<?').bind(now - 6e5).run();
      const n = await env.DB.prepare('SELECT COUNT(*) n FROM attempts WHERE ip=?').bind(ip).first();
      if (n.n >= 5) return err(429, 'Too many attempts, try again in 10 minutes');
      const body = await request.json().catch(() => ({}));
      const ok = safeEq(await sha(String(body.password || '')), await sha(env.ADMIN_PASSWORD));
      if (!ok) { await env.DB.prepare('INSERT INTO attempts(ip,ts) VALUES(?,?)').bind(ip, now).run(); return err(401, 'Wrong password'); }
      return json({ ok: true }, 200, { 'set-cookie': cookie(await makeToken(env), 604800) });
    }
    if (a === 'logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });

    if (a === 'admin') {
      if (!(await isAdmin(request, env))) return err(401, 'Unauthorized');
      if (b === 'me') return json({ ok: true });
      if (b === 'all' && method === 'GET') {
        const [cats, items, offers, settings, o] = await Promise.all([getColl(env, 'cats'), getColl(env, 'items'), getColl(env, 'offers'), getSettings(env),
          env.DB.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 300').all()]);
        return json({ cats, items, offers, settings, orders: o.results.map((x) => ({ ...x, lines: JSON.parse(x.lines) })) });
      }
      if (b === 'settings' && method === 'PUT') {
        const body = await request.json();
        const allowed = ['name', 'logo', 'hero', 'welcomeAr', 'welcomeEn', 'color', 'wa', 'phone', 'maps', 'instagram', 'snapchat', 'tiktok', 'x', 'hours', 'address', 'tables'];
        const st = [];
        for (const k of allowed) if (k in body) st.push(env.DB.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(k, clean(body[k], 600)));
        if (st.length) await env.DB.batch(st);
        return json({ ok: true });
      }
      if (COLLS.includes(b) && (method === 'POST' || method === 'PUT')) {
        const body = await request.json();
        const id = clean(body.id || crypto.randomUUID().slice(0, 8), 40).replace(/[^\w-]/g, '');
        delete body.id;
        const d = {};
        for (const [k, v] of Object.entries(body)) d[k] = typeof v === 'number' || typeof v === 'boolean' ? v : clean(v, 600);
        await env.DB.prepare('INSERT INTO docs(coll,id,data) VALUES(?,?,?) ON CONFLICT(coll,id) DO UPDATE SET data=excluded.data').bind(b, id, JSON.stringify(d)).run();
        return json({ ok: true, id });
      }
      if (COLLS.includes(b) && c && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM docs WHERE coll=? AND id=?').bind(b, c).run();
        return json({ ok: true });
      }
      if (b === 'orders' && c && method === 'PATCH') {
        const { status } = await request.json();
        if (!STATUSES.includes(status)) return err(400, 'Bad status');
        await env.DB.prepare('UPDATE orders SET status=? WHERE id=?').bind(status, +c).run();
        return json({ ok: true });
      }
      if (b === 'upload' && method === 'POST') {
        if (!env.IMAGES) return err(500, 'R2 bucket IMAGES is not bound');
        const type = request.headers.get('content-type') || '';
        if (!/^image\/(png|jpeg|webp|gif)$/.test(type)) return err(400, 'Only png/jpeg/webp/gif');
        const buf = await request.arrayBuffer();
        if (buf.byteLength > 5 * 1024 * 1024) return err(413, 'Max 5 MB');
        const key = crypto.randomUUID() + '.' + type.split('/')[1];
        await env.IMAGES.put(key, buf, { httpMetadata: { contentType: type } });
        return json({ url: '/api/img/' + key });
      }
    }
    return err(404, 'Not found');
  } catch (e) {
    return err(500, 'Server error');
  }
}

async function createOrder(request, env) {
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.lines) || !body.lines.length || body.lines.length > 60) return err(400, 'Empty order');
  const [items, offers] = await Promise.all([getColl(env, 'items'), getColl(env, 'offers')]);
  const now = new Date().toISOString().slice(0, 10);
  const lines = []; let total = 0;
  for (const l of body.lines) {
    const qty = Math.min(50, Math.max(1, parseInt(l.qty) || 1));
    if (l.offer) {
      const o = offers.find((x) => x.id === l.offer && x.show !== false && (!x.end || x.end >= now));
      if (!o) return err(400, 'Offer unavailable');
      const unit = num(o.newPrice);
      lines.push({ nameAr: o.nameAr, nameEn: o.nameEn, qty, unit, extras: [], note: clean(l.note, 200) });
      total += unit * qty; continue;
    }
    const it = items.find((x) => x.id === l.id && x.show !== false && x.avail !== false);
    if (!it) return err(400, 'Item unavailable');
    let unit = num(+it.disc > 0 ? it.disc : it.price), size = null;
    const sizes = parseOpts(it.sizes), extras = parseOpts(it.extras);
    if (sizes.length) { size = sizes[Number.isInteger(l.size) && sizes[l.size] ? l.size : 0]; unit += size.p; }
    const ex = [...new Set((Array.isArray(l.extras) ? l.extras : []).filter((i) => Number.isInteger(i) && extras[i]))].map((i) => extras[i]);
    ex.forEach((e) => (unit += e.p));
    unit = Math.round(unit * 100) / 100;
    lines.push({ nameAr: it.nameAr, nameEn: it.nameEn, qty, unit, size: size && size.n, extras: ex.map((e) => e.n), note: clean(l.note, 200) });
    total += unit * qty;
  }
  total = Math.round(total * 100) / 100;
  const tbl = clean(body.table, 20) || '-', note = clean(body.note, 300);
  const r = await env.DB.prepare('INSERT INTO orders(table_no,lines,note,total,status,created_at) VALUES(?,?,?,?,?,?)').bind(tbl, JSON.stringify(lines), note, total, 'new', Date.now()).run();
  return json({ ok: true, no: r.meta.last_row_id, table: tbl, lines, note, total });
}
