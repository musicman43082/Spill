import { router } from 'expo-router';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { deleteAccount, showError, unblock, useAction, useBlocked, useMakes, usePostMenu, useRequests, useSaved } from '../../api';
import { useAuth } from '../../auth';
import { supabase } from '../../supabase';
import { Bar, Btn, C, dishColor, Empty, Header, MakeRow, Pic, s, T, Waiting } from '../../ui';

export default function You() {
  const { uid, name } = useAuth();
  return (
    <ScrollView>
      <Bar style="light" />
      <Header title={name ? `${name}’s kitchen` : 'Your kitchen'} sub="Everything you saved, cooked and asked for." />
      <View style={s.pad}>
        {uid ? <Kitchen uid={uid} named={!!name} /> : (
          <Empty>
            <T>Sign in to save dishes, vote, and post what you cook.</T>
            <Btn label="Sign in or join" onPress={() => router.push('/sign-in')} />
          </Empty>
        )}
      </View>
    </ScrollView>
  );
}

function Kitchen({ uid, named }: { uid: string; named: boolean }) {
  const saved = useSaved();
  const makes = useMakes({ author: uid });
  const requests = useRequests();
  const blocked = useBlocked();
  const menu = usePostMenu();
  const free = useAction(unblock);
  const remove = useAction(deleteAccount);
  const mine = requests.data?.filter((r) => r.author_id === uid);

  const signOut = () => supabase.auth.signOut({ scope: 'local' }).then(({ error }) => error && showError(error));
  const confirmDelete = () =>
    Alert.alert('Delete your account?', 'Your recipes, photos, posts and votes will be gone for good.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete everything', style: 'destructive', onPress: () => remove.mutate(uid) },
    ]);

  return (
    <>
      <View style={s.row}>
        <Btn label="Share a recipe" onPress={() => router.push(named ? '/new-dish' : '/sign-in')} />
        <Btn label="Change name" color={C.mustard} onPress={() => router.push('/sign-in')} />
      </View>

      <T v="h2" style={s.h2}>Saved</T>
      <Waiting query={saved} />
      {saved.data?.length === 0 && (
        <Empty>
          <T>Tap Save on a dish and it lands here.</T>
          <Btn label="Find a dish" onPress={() => router.navigate('/')} />
        </Empty>
      )}
      <View style={[s.row, { alignItems: 'stretch' }]}>
        {saved.data?.map((d) => {
          const { bg, fg } = dishColor(d);
          return (
            <Pressable key={d.id} accessibilityRole="button"
              onPress={() => router.push({ pathname: '/dish/[id]', params: { id: d.id } })}
              style={{ width: '47%', borderRadius: 22, padding: 12, gap: 8, backgroundColor: bg }}>
              <View style={{ aspectRatio: 1, borderRadius: 14, overflow: 'hidden' }}>
                <Pic photo={d.photo_path} art={d.art} label={d.name} />
              </View>
              <T v="bold" style={{ color: fg, textAlign: 'center' }}>{d.name}</T>
            </Pressable>
          );
        })}
      </View>

      <T v="h2" style={s.h2}>You made</T>
      <Waiting query={makes} />
      {makes.data?.length === 0 && <Empty><T>Nothing yet. Cook something tonight.</T></Empty>}
      {makes.data?.map((m) => (
        <MakeRow key={m.id} make={m} showDish
          onMore={() => menu({ type: 'make', id: m.id, authorId: uid, author: 'you', photo: m.photo_path })} />
      ))}

      <T v="h2" style={s.h2}>You asked for</T>
      {mine?.length === 0 && (
        <Empty>
          <T>No requests yet.</T>
          <Btn label="Spill it" onPress={() => router.navigate('/spill')} />
        </Empty>
      )}
      {mine?.map((r) => <T key={r.id}><T v="bold">{r.dish}</T> from {r.place}</T>)}

      {!!blocked.data?.length && <T v="h2" style={s.h2}>Blocked</T>}
      {blocked.data?.map((b) => (
        <View key={b.blocked_id} style={[s.row, { justifyContent: 'space-between' }]}>
          <T v="bold">{b.person?.display_name ?? 'A cook'}</T>
          <Btn label="Unblock" color={C.pink} onPress={() => free.mutate(b.blocked_id)} />
        </View>
      ))}

      <T v="h2" style={s.h2}>Account</T>
      <View style={{ gap: 10 }}>
        <Btn label="Sign out" color={C.mustard} onPress={signOut} />
        <Btn label="Delete my account" color={C.pink} busy={remove.isPending} onPress={confirmDelete} />
      </View>
    </>
  );
}
