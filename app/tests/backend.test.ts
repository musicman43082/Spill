/// <reference types="node" />
// Runs against the LOCAL Supabase only: `npm run test:backend` (start it with `npm run db`).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
assert.match(url, /^http:\/\/(127\.0\.0\.1|localhost):/, 'Refusing to run against anything but local Supabase');

const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const run = Date.now();
type User = { db: SupabaseClient; id: string };

async function mailedCode(email: string): Promise<string> {
  const mail = url.replace(/:\d+$/, ':54324');
  for (let i = 0; i < 40; i++) {
    const list = await (await fetch(`${mail}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (list.messages?.length) {
      const msg = await (await fetch(`${mail}/api/v1/message/${list.messages[0].ID}`)).json();
      const code = /\b\d{6}\b/.exec(msg.Text)?.[0];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`No code arrived for ${email}`);
}

async function signUp(name: string): Promise<User> {
  const db = client();
  const email = `${name}-${run}@example.com`;
  const sent = await db.auth.signInWithOtp({ email });
  assert.equal(sent.error, null);
  const { data, error } = await db.auth.verifyOtp({ email, token: await mailedCode(email), type: 'email' });
  assert.equal(error, null);
  const id = data.user!.id;
  const named = await db.from('profiles').update({ display_name: name }).eq('id', id);
  assert.equal(named.error, null);
  return { db, id };
}

const recipe = {
  name: 'Test soup', minutes: 20, serves: 2, allergens: 'None',
  ingredients: [{ qty: 1, unit: 'cup', item: 'water' }], steps: ['Boil.'],
};
const anon = client();
let ana: User, ben: User, cy: User, dee: User;

before(async () => {
  [ana, ben, cy, dee] = await Promise.all(['ana', 'ben', 'cy', 'dee'].map(signUp));
});
after(async () => {
  for (const u of [ana, ben, cy, dee]) await u?.db.rpc('delete_my_account');
});

const post = async (u: User, extra = {}) => {
  const { data, error } = await u.db.from('dishes').insert({ ...recipe, ...extra }).select().single();
  assert.equal(error, null);
  return data!;
};
const sees = async (db: SupabaseClient, table: string, id: string) =>
  (await db.from(table).select('id').eq('id', id)).data!.length === 1;

test('signed-out people can read but not post', async () => {
  const dish = await post(ana);
  assert.ok(await sees(anon, 'dishes', dish.id));
  assert.ok((await anon.from('dishes').insert(recipe)).error);
  assert.ok((await anon.from('requests').insert({ dish: 'Pho', place: 'Here' })).error);
  assert.ok((await anon.from('reports').select()).error);
});

test('nobody can post as someone else or award themselves a badge', async () => {
  assert.ok((await ben.db.from('dishes').insert({ ...recipe, author_id: ana.id })).error);
  assert.ok((await ben.db.from('dishes').insert({ ...recipe, is_official: true })).error);
  assert.ok((await ben.db.from('profiles').update({ role: 'chef' }).eq('id', ben.id)).error);
  assert.ok((await ben.db.from('dishes').insert({ ...recipe, photo_path: `${ana.id}/x.jpg` })).error);
});

test('people can change or delete only their own things', async () => {
  const dish = await post(ana);
  await ben.db.from('dishes').delete().eq('id', dish.id);
  assert.ok(await sees(anon, 'dishes', dish.id));
  await ben.db.from('profiles').update({ display_name: 'Hacked' }).eq('id', ana.id);
  const { data } = await anon.from('profiles').select('display_name').eq('id', ana.id).single();
  assert.equal(data!.display_name, 'ana');
  await ana.db.from('dishes').delete().eq('id', dish.id);
  assert.ok(!(await sees(anon, 'dishes', dish.id)));
});

test('votes count once per person and stay private', async () => {
  const { data: req } = await ana.db.from('requests').insert({ dish: 'Pho', place: 'Here' }).select().single();
  const count = async () =>
    (await anon.from('requests').select('vote_count').eq('id', req!.id).single()).data!.vote_count;
  assert.equal(await count(), 1);
  assert.equal((await ben.db.from('request_votes').insert({ request_id: req!.id })).error, null);
  assert.ok((await ben.db.from('request_votes').insert({ request_id: req!.id })).error);
  assert.equal(await count(), 2);
  assert.equal((await ben.db.from('request_votes').select().eq('request_id', req!.id)).data!.length, 1);
  assert.ok((await ben.db.from('requests').update({ vote_count: 999 }).eq('id', req!.id)).error);
  await ben.db.from('request_votes').delete().eq('request_id', req!.id);
  assert.equal(await count(), 1);
});

test('blocking hides both people from each other, and only them', async () => {
  const [a, b] = [await post(ana), await post(ben)];
  assert.equal((await ana.db.from('blocks').insert({ blocked_id: ben.id })).error, null);
  assert.ok(!(await sees(ana.db, 'dishes', b.id)));
  assert.ok(!(await sees(ben.db, 'dishes', a.id)));
  assert.ok(await sees(cy.db, 'dishes', b.id));
  assert.equal((await ben.db.from('blocks').select()).data!.length, 0);
  await ana.db.from('blocks').delete().eq('blocked_id', ben.id);
  assert.ok(await sees(ana.db, 'dishes', b.id));
});

test('a post is hidden after three different people report it', async () => {
  const dish = await post(ana);
  const report = { target_type: 'dish', target_id: dish.id, reason: 'Spam' };
  assert.equal((await ben.db.from('reports').insert(report)).error, null);
  assert.ok((await ben.db.from('reports').insert(report)).error);
  assert.equal((await cy.db.from('reports').insert(report)).error, null);
  assert.ok(await sees(anon, 'dishes', dish.id));
  assert.equal((await dee.db.from('reports').insert(report)).error, null);
  assert.ok(!(await sees(anon, 'dishes', dish.id)));
  assert.ok(await sees(ana.db, 'dishes', dish.id));
});

test('photos go only in your own folder, as JPEGs', async () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer;
  const up = (u: User, path: string, contentType = 'image/jpeg') =>
    u.db.storage.from('photos').upload(path, jpeg, { contentType });
  const mine = `${ana.id}/a.jpg`;
  assert.equal((await up(ana, mine)).error, null);
  assert.ok((await up(ben, `${ana.id}/b.jpg`)).error);
  assert.ok((await up(ana, `${ana.id}/c.html`, 'text/html')).error);
  const link = ana.db.storage.from('photos').getPublicUrl(mine).data.publicUrl;
  assert.equal((await fetch(link)).status, 200);
  await ben.db.storage.from('photos').remove([mine]);
  assert.equal((await ana.db.storage.from('photos').list(ana.id)).data!.length, 1);
  assert.equal((await ana.db.storage.from('photos').remove([mine])).data!.length, 1);
});

test('sections and sources are checked, and only staff set sections and features', async () => {
  assert.ok((await anon.from('sections').select('slug')).data!.some((s) => s.slug === 'sauces'));
  const source = { source_name: 'Old cookbook', source_url: 'https://example.com/pie' };
  const dish = await post(ana, { section: 'sauces', ...source });
  assert.equal(dish.section, 'sauces');
  const refused = [
    { section: 'made-up' },
    { source_name: 'X site', source_url: 'http://example.com' },
    { source_name: 'X site', source_url: 'javascript:alert(1)' },
    { source_name: 'X site', source_url: 'https://good.com@evil.com/' },
    { source_url: 'https://example.com' },
  ];
  for (const extra of refused) {
    assert.ok((await ana.db.from('dishes').insert({ ...recipe, ...extra })).error, JSON.stringify(extra));
  }
  assert.ok((await ana.db.from('sections').insert({ slug: 'mine', name: 'Mine' })).error);
  assert.ok((await ana.db.from('features').insert({ dish_id: dish.id, prompt: 'Pick me' })).error);
  assert.equal((await anon.from('features').select('id')).error, null);
});

test('posting is rate limited', async () => {
  const results = [];
  for (let i = 0; i < 21; i++) {
    results.push(await dee.db.from('requests').insert({ dish: `Dish ${i}`, place: 'Here' }));
  }
  assert.equal(results[19].error, null);
  assert.match(results[20].error!.message, /very fast/);
});

test('deleting an account removes the person and their posts', async () => {
  const eve = await signUp('eve');
  const dish = await post(eve);
  assert.equal((await eve.db.rpc('delete_my_account')).error, null);
  assert.ok(!(await sees(anon, 'dishes', dish.id)));
  assert.ok(!(await sees(anon, 'profiles', eve.id)));
  assert.ok((await anon.rpc('delete_my_account')).error);
});
