import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { authorName, type Dish, madeCount, setSaved, showError, useAction, useDish, useMakes, usePostMenu, useSaved } from '../../api';
import { useAuth } from '../../auth';
import { scaleQty, siteName } from '../../logic';
import { Bar, Btn, C, dishColor, MakeRow, More, Pic, s, SourceTag, T, Waiting } from '../../ui';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function DishScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useDish(id);
  if (!query.data) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
        <Waiting query={query} />
        {query.isSuccess && <T v="h2">That dish is not here any more.</T>}
        <Btn label="Back" onPress={back} />
      </View>
    );
  }
  return <DishView dish={query.data} />;
}

function DishView({ dish }: { dish: Dish }) {
  const { top, bottom } = useSafeAreaInsets();
  const { gate } = useAuth();
  const [servings, setServings] = useState(dish.serves);
  const [got, setGot] = useState<Record<number, boolean>>({});
  const makes = useMakes({ dish: dish.id });
  const save = useAction(setSaved);
  const menu = usePostMenu(back);
  const makeMenu = usePostMenu();
  const { bg } = dishColor(dish);
  const author = authorName(dish.author);
  const saved = !!useSaved().data?.some((d) => d.id === dish.id);
  const change = (n: number) => setServings((v) => Math.min(24, Math.max(1, v + n)));
  const round = { width: 48, height: 48, paddingHorizontal: 0 };

  return (
    <View style={{ flex: 1 }}>
      <Bar style="dark" />
      <ScrollView contentContainerStyle={{ paddingBottom: bottom }}>
        <View style={{ height: 300 + top, paddingTop: dish.photo_path ? 0 : top, backgroundColor: bg, overflow: 'hidden' }}>
          <Pic photo={dish.photo_path} art={dish.art} label={dish.name} />
        </View>
        <View style={[s.pad, { paddingTop: 16 }]}>
          <SourceTag dish={dish} />
          <T v="h1" style={{ marginTop: 6 }}>{dish.name}</T>
          <T style={{ color: C.mid }}>{author.replace(/\.$/, '')}. {dish.minutes} min.</T>
          <T><T v="bold">Contains:</T> {dish.allergens}</T>
          {!!dish.source_name && <T><T v="bold">Recipe from:</T> {dish.source_name}</T>}
          {!!dish.source_url && (
            <Pressable accessibilityRole="link" hitSlop={10} style={{ alignSelf: 'flex-start' }}
              onPress={() => { Linking.openURL(dish.source_url!).catch(showError); }}>
              <T v="bold" style={{ color: C.red, textDecorationLine: 'underline' }}>
                See the original at {siteName(dish.source_url)}
              </T>
            </Pressable>
          )}
          <Btn label="Cook with the sous chef" style={{ marginTop: 16 }}
            onPress={() => router.push({ pathname: '/cook/[id]', params: { id: dish.id, servings } })} />
          <View style={[s.row, { marginTop: 10, flexWrap: 'nowrap' }]}>
            <Btn grow outline label="I made this" color={C.white}
              onPress={() => router.dismissTo({ pathname: '/made', params: { dish: dish.id } })} />
            <Btn label={saved ? 'Saved' : 'Save'} color={C.light} selected={saved}
              onPress={gate(() => { if (!save.isPending) save.mutate({ id: dish.id, on: !saved }); })} />
          </View>

          <T v="h2" style={s.h2}>Ingredients</T>
          <View style={s.row}>
            <T style={{ flex: 1 }}>Serves <T v="bold">{servings}</T></T>
            <Btn label="−" color={C.light} onPress={() => change(-1)} style={round} />
            <Btn label="+" color={C.light} onPress={() => change(1)} style={round} />
          </View>
          {dish.ingredients.map(({ qty, unit, item }, i) => (
            <Pressable key={i} accessibilityRole="checkbox" accessibilityState={{ checked: !!got[i] }}
              onPress={() => setGot((g) => ({ ...g, [i]: !g[i] }))}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50, borderBottomWidth: 1, borderColor: C.light, opacity: got[i] ? 0.45 : 1 }}>
              <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: C.red, backgroundColor: got[i] ? C.red : C.white }} />
              <T style={{ flex: 1, textDecorationLine: got[i] ? 'line-through' : 'none' }}>{item}</T>
              <T v="bold">{scaleQty(qty, servings, dish.serves)} {unit}</T>
            </Pressable>
          ))}

          <T v="h2" style={s.h2}>Method</T>
          {dish.steps.map((step, i) => (
            <View key={i} style={{ flexDirection: 'row', paddingVertical: 8 }}>
              <T v="h2" style={{ color: C.red, width: 40 }}>{i + 1}</T>
              <T style={{ flex: 1 }}>{step}</T>
            </View>
          ))}

          <T v="h2" style={s.h2}>Made {madeCount(dish)} {madeCount(dish) === 1 ? 'time' : 'times'}</T>
          <Waiting query={makes} />
          {makes.data?.length === 0 && <T>Nobody has posted one yet. Be the first.</T>}
          {makes.data?.map((m) => (
            <MakeRow key={m.id} make={m} onMore={() =>
              makeMenu({ type: 'make', id: m.id, authorId: m.author_id, author: authorName(m.author), photo: m.photo_path })} />
          ))}
        </View>
      </ScrollView>
      <Btn label="Back" color={C.white} onPress={back} style={{ position: 'absolute', left: 16, top: top + 8 }} />
      <View style={{ position: 'absolute', right: 16, top: top + 10, borderRadius: 22, backgroundColor: C.white }}>
        <More onPress={() => menu({ type: 'dish', id: dish.id, authorId: dish.author_id, author, photo: dish.photo_path })} />
      </View>
    </View>
  );
}
