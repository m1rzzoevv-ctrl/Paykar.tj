// Adds the Tajik products in tajik-products.json to the shop through the admin API.
// Safe to run again: categories and products that already exist (same slug / sku) are skipped.
//
//   API_URL=http://localhost:3000 ADMIN_USER=admin ADMIN_PASSWORD=... node scripts/add-tajik-products.mjs
//
// Needs an admin with the `admin` or `super_admin` role.
import { readFile } from 'node:fs/promises';

const API = (process.env.API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const user = process.env.ADMIN_USER ?? 'admin';
const pass = process.env.ADMIN_PASSWORD;
if (!pass) {
  console.error('Set ADMIN_PASSWORD (and ADMIN_USER if it is not "admin").');
  process.exit(1);
}

const data = JSON.parse(await readFile(new URL('./tajik-products.json', import.meta.url), 'utf8'));

let token = '';
async function api(path, init = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path} → ${res.status}: ${body?.message ?? text}`);
  return body;
}

({ accessToken: token } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username: user, password: pass }) }));

// list calls answer { data, meta } pages of at most 100
async function all(path) {
  const out = [];
  for (let page = 1; ; page++) {
    const r = await api(`${path}${path.includes('?') ? '&' : '?'}limit=100&page=${page}`);
    out.push(...r.data);
    if (page >= r.meta.totalPages) return out;
  }
}

const bySlug = new Map((await all('/categories')).map((c) => [c.slug, c]));
for (const c of data.categories) {
  if (bySlug.has(c.slug)) continue;
  const made = await api('/categories', { method: 'POST', body: JSON.stringify(c) });
  bySlug.set(made.slug, made);
  console.log(`+ category ${made.slug}`);
}

// every sku already in the shop, active or not
const have = new Set((await all('/products?includeInactive=true')).map((p) => p.sku));

let added = 0;
for (const { cat, ...p } of data.products) {
  if (have.has(p.sku)) continue;
  const c = bySlug.get(cat);
  if (!c) throw new Error(`No category "${cat}" for ${p.sku}`);
  await api('/products', { method: 'POST', body: JSON.stringify({ ...p, categoryId: c.id }) });
  added++;
  console.log(`+ ${p.sku}  ${p.name}`);
}
console.log(`Done: ${added} added, ${data.products.length - added} were already there.`);
