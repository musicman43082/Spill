import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import { useAuth } from './auth';
import type { Ingredient } from './logic';
import { supabase } from './supabase';

type Author = { display_name: string | null } | null;
export type Dish = {
  id: string;
  author_id: string;
  author: Author;
  name: string;
  inspired_by: string | null;
  minutes: number;
  serves: number;
  allergens: string;
  ingredients: Ingredient[];
  steps: string[];
  photo_path: string | null;
  art: string | null;
  is_official: boolean;
  section: string | null;
  source_name: string | null;
  source_url: string | null;
  makes: { count: number }[];
};
export type Make = {
  id: string;
  author_id: string;
  author: Author;
  outcome: string;
  note: string;
  photo_path: string | null;
  dish: { id: string; name: string; art: string | null } | null;
};
export type Request = {
  id: string;
  author_id: string;
  dish: string;
  place: string;
  vote_count: number;
  answers: { id: string }[];
};
export type Section = { slug: string; name: string };
export type Feature = { id: string; label: string; prompt: string; dish: Dish };
export type Photo = { uri: string; width: number };

const DISH = '*, author:profiles!dishes_author_id_fkey(display_name), makes(count)';
const MAKE = '*, author:profiles!makes_author_id_fkey(display_name), dish:dishes!makes_dish_id_fkey(id, name, art)';

/** Unwraps a Supabase reply, turning its error into a thrown one. */
async function ok<T>(reply: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await reply;
  if (error) throw new Error(error.message);
  return data as T;
}

export const authorName = (a: Author) => a?.display_name ?? 'A cook';
export const madeCount = (d: Dish) => d.makes[0]?.count ?? 0;
export const photoUrl = (path: string) => supabase.storage.from('photos').getPublicUrl(path).data.publicUrl;

export function showError(e: unknown) {
  console.warn(e);
  const message = e instanceof Error ? e.message : '';
  const offline = /network|fetch|timed? ?out/i.test(message);
  Alert.alert('That did not work', offline ? 'Check your connection and try again.' : message || 'Try again.');
}

// ---------- reading. Keys include the person, because blocks change what each one sees. ----------

export function useDishes(section: string | null = null) {
  const { uid } = useAuth();
  return useQuery({
    queryKey: ['dishes', uid, section],
    queryFn: () => {
      const all = supabase.from('dishes').select(DISH);
      return ok<Dish[]>((section ? all.eq('section', section) : all).order('created_at', { ascending: false }).limit(50));
    },
  });
}

export function useSections() {
  return useQuery({
    queryKey: ['sections'],
    queryFn: () => ok<Section[]>(supabase.from('sections').select('slug, name').order('sort')),
  });
}

/** The current Sauce of the Week, if any. The database only shows features that are running now. */
export function useFeature() {
  const { uid } = useAuth();
  return useQuery({
    queryKey: ['feature', uid],
    queryFn: () =>
      ok<Feature | null>(
        supabase.from('features').select(`id, label, prompt, dish:dishes!features_dish_id_fkey!inner(${DISH})`)
          .order('starts_at', { ascending: false }).limit(1).maybeSingle(),
      ),
  });
}

export function useDish(id: string) {
  const { uid } = useAuth();
  return useQuery({
    queryKey: ['dish', id, uid],
    queryFn: () => ok<Dish | null>(supabase.from('dishes').select(DISH).eq('id', id).maybeSingle()),
  });
}

export function useMakes(filter: { dish: string } | { author: string | null }) {
  const { uid } = useAuth();
  const [column, value] = 'dish' in filter ? ['dish_id', filter.dish] : ['author_id', filter.author];
  return useQuery({
    queryKey: ['makes', column, value, uid],
    enabled: !!value,
    queryFn: () =>
      ok<Make[]>(
        supabase.from('makes').select(MAKE).eq(column, value!).order('created_at', { ascending: false }).limit(50),
      ),
  });
}

export function useRequests() {
  const { uid } = useAuth();
  return useQuery({
    queryKey: ['requests', uid],
    queryFn: () =>
      ok<Request[]>(
        supabase.from('requests').select('*, answers:dishes!dishes_request_id_fkey(id)')
          .order('vote_count', { ascending: false }).order('created_at').limit(100),
      ),
  });
}

export function useVotes() {
  const { uid } = useAuth();
  return useQuery({
    queryKey: ['votes', uid],
    enabled: !!uid,
    queryFn: async () =>
      (await ok<{ request_id: string }[]>(supabase.from('request_votes').select('request_id')))
        .map((v) => v.request_id),
  });
}

export function useSaved() {
  const { uid } = useAuth();
  return useQuery({
    queryKey: ['saves', uid],
    enabled: !!uid,
    queryFn: async () =>
      (await ok<{ dish: Dish | null }[]>(
        supabase.from('saves').select(`dish:dishes!saves_dish_id_fkey(${DISH})`)
          .order('created_at', { ascending: false }),
      )).flatMap((s) => s.dish ?? []),
  });
}

export function useBlocked() {
  const { uid } = useAuth();
  return useQuery({
    queryKey: ['blocks', uid],
    enabled: !!uid,
    queryFn: () =>
      ok<{ blocked_id: string; person: Author }[]>(
        supabase.from('blocks').select('blocked_id, person:profiles!blocks_blocked_id_fkey(display_name)'),
      ),
  });
}

// ---------- writing. Everything on screen refreshes after a change. ----------

export function useAction<T, R = unknown>(fn: (input: T) => Promise<R>, onDone?: (result: R) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result) => {
      await client.invalidateQueries();
      onDone?.(result);
    },
    onError: showError,
  });
}

export const setSaved = ({ id, on }: { id: string; on: boolean }) =>
  ok(on ? supabase.from('saves').insert({ dish_id: id }) : supabase.from('saves').delete().eq('dish_id', id));

export const setVote = ({ id, on }: { id: string; on: boolean }) =>
  ok(on
    ? supabase.from('request_votes').insert({ request_id: id })
    : supabase.from('request_votes').delete().eq('request_id', id));

export const addRequest = (r: { dish: string; place: string }) => ok(supabase.from('requests').insert(r));

export const setName = ({ uid, name }: { uid: string; name: string }) =>
  ok(supabase.from('profiles').update({ display_name: name.trim() }).eq('id', uid));

export const unblock = (id: string) => ok(supabase.from('blocks').delete().eq('blocked_id', id));

export async function pickPhoto(): Promise<Photo | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return result.canceled ? null : { uri: result.assets[0].uri, width: result.assets[0].width };
}

/** Shrinks the photo and re-saves it as a new JPEG, which drops location data from the original. */
async function uploadPhoto(uid: string, photo: Photo): Promise<string> {
  const image = await ImageManipulator.manipulate(photo.uri)
    .resize({ width: Math.min(1400, photo.width) }).renderAsync();
  const { uri } = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  const path = `${uid}/${Date.now()}.jpg`;
  const body = await new File(uri).arrayBuffer();
  await ok(supabase.storage.from('photos').upload(path, body, { contentType: 'image/jpeg' }));
  return path;
}

async function insertWithPhoto(table: 'dishes' | 'makes', uid: string, row: object, photo: Photo | null) {
  const photo_path = photo ? await uploadPhoto(uid, photo) : null;
  try {
    return await ok<{ id: string }>(
      supabase.from(table).insert({ ...row, photo_path }).select('id').single(),
    );
  } catch (e) {
    if (photo_path) await supabase.storage.from('photos').remove([photo_path]);
    throw e;
  }
}

export type NewDish = Pick<Dish, 'name' | 'inspired_by' | 'minutes' | 'serves' | 'allergens' | 'ingredients' | 'steps'
  | 'section' | 'source_name' | 'source_url'>
  & { request_id: string | null };
export const addDish = (i: { uid: string; dish: NewDish; photo: Photo | null }) =>
  insertWithPhoto('dishes', i.uid, i.dish, i.photo);
export const addMake = (i: {
  uid: string; make: { dish_id: string; outcome: string; note: string }; photo: Photo | null;
}) => insertWithPhoto('makes', i.uid, i.make, i.photo);

export async function deleteAccount(uid: string) {
  const photos = supabase.storage.from('photos');
  // Storage lists 100 files at a time.
  for (;;) {
    const files = await ok<{ name: string }[]>(photos.list(uid, { limit: 100 }));
    if (!files.length) break;
    const removed = await ok<unknown[]>(photos.remove(files.map((f) => `${uid}/${f.name}`)));
    if (!removed.length) throw new Error('Your photos could not be deleted. Try again.');
  }
  await ok(supabase.rpc('delete_my_account'));
  await supabase.auth.signOut({ scope: 'local' });
}

type Post = { type: 'dish' | 'make' | 'request'; id: string; authorId: string; author: string; photo?: string | null };
const TABLE = { dish: 'dishes', make: 'makes', request: 'requests' } as const;

/** The "More" menu on every post: delete your own, or report and block. */
export function usePostMenu(onGone?: () => void) {
  const { uid, gate } = useAuth();
  const remove = useAction(async (p: Post) => {
    await ok(supabase.from(TABLE[p.type]).delete().eq('id', p.id));
    if (p.photo) await supabase.storage.from('photos').remove([p.photo]);
  }, onGone);
  const block = useAction((p: Post) => ok(supabase.from('blocks').insert({ blocked_id: p.authorId })), onGone);
  const report = useAction(
    async ({ p, reason }: { p: Post; reason: string }) => {
      const { error } = await supabase.from('reports')
        .insert({ target_type: p.type, target_id: p.id, reason });
      if (error && error.code !== '23505') throw new Error(error.message); // 23505: already reported
    },
    () => Alert.alert('Thanks for telling us', 'We will take a look.'),
  );

  return (p: Post) => {
    const cancel = { text: 'Cancel', style: 'cancel' } as const;
    if (p.authorId === uid) {
      Alert.alert('Delete this post?', 'It will be gone for everyone.', [
        cancel,
        { text: 'Delete', style: 'destructive', onPress: () => remove.mutate(p) },
      ]);
      return;
    }
    const askWhy = () =>
      Alert.alert('What is wrong with it?', undefined, [
        ...['Spam', 'Offensive or unsafe', 'Copied without credit'].map((reason) => ({
          text: reason, onPress: () => report.mutate({ p, reason }),
        })),
        cancel,
      ]);
    gate(() =>
      Alert.alert('This post', undefined, [
        { text: 'Report it', onPress: askWhy },
        { text: `Block ${p.author}`, style: 'destructive', onPress: () => block.mutate(p) },
        cancel,
      ]),
    )();
  };
}
