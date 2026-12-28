import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Keyboard, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { addRequest, setVote, useAction, usePostMenu, useRequests, useVotes } from '../../api';
import { useAuth } from '../../auth';
import { Bar, Btn, C, Empty, Field, Header, More, s, T, Waiting } from '../../ui';

export default function Spill() {
  const { gate } = useAuth();
  const requests = useRequests();
  const votes = useVotes();
  const menu = usePostMenu();
  const vote = useAction(setVote);
  const [dish, setDish] = useState('');
  const [place, setPlace] = useState('');
  const add = useAction(addRequest, () => {
    setDish('');
    setPlace('');
    Keyboard.dismiss();
  });

  const submit = gate(() => {
    const row = { dish: dish.trim(), place: place.trim() };
    if (row.dish.length < 2 || row.place.length < 2) Alert.alert('Almost there', 'Add the dish and who makes it.');
    else add.mutate(row);
  });

  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      refreshControl={<RefreshControl refreshing={requests.isRefetching} onRefresh={() => { requests.refetch(); }} />}>
      <Bar style="light" />
      <Header title="Spill it" sub="Ask for a recipe you crave. The most wanted go to the restaurant." />
      <View style={s.pad}>
        <View style={{ backgroundColor: C.mustard, borderRadius: 24, padding: 18, gap: 10 }}>
          <Field label="What dish do you want?" value={dish} onChangeText={setDish} maxLength={60} placeholder="Brown butter gnocchi" />
          <Field label="Who makes it?" value={place} onChangeText={setPlace} maxLength={60} placeholder="Restaurant or cook" />
          <Btn label="Spill it" busy={add.isPending} onPress={submit} style={{ marginTop: 6 }} />
        </View>

        <T v="h2" style={s.h2}>Most wanted in Columbus</T>
        <Waiting query={requests} />
        {requests.data?.length === 0 && <Empty><T>Nobody has asked for anything yet. Go first.</T></Empty>}
        {requests.data?.map((r) => {
          const voted = !!votes.data?.includes(r.id);
          return (
            <View key={r.id} style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderColor: C.pink }}>
              <Pressable testID={`vote-${r.dish}`} accessibilityRole="button" accessibilityState={{ selected: voted }}
                accessibilityLabel={`Vote for ${r.dish}, ${r.vote_count} votes`}
                onPress={gate(() => { if (!vote.isPending) vote.mutate({ id: r.id, on: !voted }); })}
                style={{ width: 66, minHeight: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: voted ? C.red : C.pink }}>
                <T v="bold" style={{ fontSize: 13, lineHeight: 16, color: voted ? C.white : C.ink }}>▲</T>
                <T v="bold" style={{ color: voted ? C.white : C.ink }}>{r.vote_count}</T>
              </Pressable>
              <View style={{ flex: 1 }}>
                <T v="bold">{r.dish}</T>
                <T v="small">{r.place}</T>
                <Pressable accessibilityRole="link" hitSlop={10}
                  onPress={r.answers.length
                    ? () => router.push({ pathname: '/dish/[id]', params: { id: r.answers[0].id } })
                    : gate(() => router.push({ pathname: '/new-dish', params: { request: r.id, name: r.dish, place: r.place } }))}>
                  <T v="bold" style={{ color: C.red, marginTop: 4 }}>
                    {r.answers.length ? 'Spilled! See the recipe' : 'I can make this'}
                  </T>
                </Pressable>
              </View>
              <More onPress={() => menu({ type: 'request', id: r.id, authorId: r.author_id, author: 'this person' })} />
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}
