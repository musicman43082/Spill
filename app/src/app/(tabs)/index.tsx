import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { authorName, type Dish, madeCount, setSaved, useAction, useDishes, usePostMenu, useSaved } from '../../api';
import { useAuth } from '../../auth';
import { Bar, Btn, C, dishColor, Empty, More, Pic, s, SourceTag, T, Waiting } from '../../ui';

const STEP_MS = 3200;

export default function Feed() {
  const [height, setHeight] = useState(0);
  const [playing, setPlaying] = useState<string | null>(null);
  const dishes = useDishes();
  const saved = useSaved();
  const { gate } = useAuth();
  const stop = useCallback(() => setPlaying(null), []);
  useFocusEffect(useCallback(() => stop, [stop]));

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <Bar style="dark" />
      {!dishes.data?.length && (
        <View style={{ flex: 1, justifyContent: 'center', padding: 18, gap: 16 }}>
          <T v="h1" style={{ color: C.red }}>Spill the Sauce</T>
          <Waiting query={dishes} />
          {dishes.isSuccess && (
            <Empty>
              <T>No dishes yet. Yours could be the first in Columbus.</T>
              <Btn label="Share a recipe" onPress={gate(() => router.push('/new-dish'))} />
            </Empty>
          )}
        </View>
      )}
      {height > 0 && !!dishes.data?.length && (
        <FlatList
          data={dishes.data}
          onRefresh={dishes.refetch}
          refreshing={dishes.isRefetching}
          keyExtractor={(d) => d.id}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={stop}
          getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          renderItem={({ item }) => (
            <Card
              dish={item}
              height={height}
              saved={!!saved.data?.some((d) => d.id === item.id)}
              playing={playing === item.id}
              onToggle={() => setPlaying((p) => (p === item.id ? null : item.id))}
              onEnd={stop}
            />
          )}
        />
      )}
    </View>
  );
}

type CardProps = { dish: Dish; height: number; saved: boolean; playing: boolean; onToggle: () => void; onEnd: () => void };
function Card({ dish, height, saved, playing, onToggle, onEnd }: CardProps) {
  const { top } = useSafeAreaInsets();
  const { gate } = useAuth();
  const save = useAction(setSaved);
  const menu = usePostMenu();
  const { bg, fg } = dishColor(dish);
  const author = authorName(dish.author);
  const [step, setStep] = useState(0);
  const [sway] = useState(() => new Animated.Value(0));
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });

  // Stand-in for real video: steps through the recipe while the plate moves.
  useEffect(() => {
    if (!playing) return;
    let n = 0;
    let live = true;
    const timer = setInterval(() => {
      n += 1;
      if (n >= dish.steps.length) end.current();
      else setStep(n);
    }, STEP_MS);
    const to = (toValue: number) =>
      Animated.timing(sway, { toValue, duration: 2400, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([to(1), to(0)]));
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (live && !reduce) loop.start();
    });
    return () => {
      live = false;
      clearInterval(timer);
      loop.stop();
      sway.setValue(0);
      setStep(0);
    };
  }, [playing, dish, sway]);

  const progress = playing ? ((step + 1) / dish.steps.length) * 100 : 0;
  return (
    <View style={{ height, backgroundColor: bg, paddingTop: top + 8, paddingHorizontal: 18, paddingBottom: 18, overflow: 'hidden' }}>
      <View style={[s.row, { justifyContent: 'space-between' }]}>
        <T v="h2" style={{ color: fg }}>Spill the Sauce</T>
        <Btn label="Share a recipe" color={C.white} onPress={gate(() => router.push('/new-dish'))}
          style={{ minHeight: 44, paddingHorizontal: 14 }} />
      </View>
      <Pressable
        testID={`play-${dish.id}`}
        accessibilityRole="button"
        accessibilityLabel={`${playing ? 'Stop' : 'Play'} ${dish.name}`}
        onPress={onToggle}
        style={{ flex: 1, marginHorizontal: -40, justifyContent: 'center', alignItems: 'center' }}>
        <Animated.View
          style={{
            width: dish.photo_path ? '80%' : '100%', height: dish.photo_path ? '92%' : '100%',
            borderRadius: dish.photo_path ? 28 : 0, overflow: dish.photo_path ? 'hidden' : 'visible',
            transform: [
              { rotate: sway.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '8deg'] }) },
              { scale: sway.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
            ],
          }}>
          <Pic photo={dish.photo_path} art={dish.art} label={dish.name} />
        </Animated.View>
        {playing ? (
          <View style={{ position: 'absolute', bottom: 6, left: 56, right: 56, backgroundColor: C.ink, borderRadius: 14, padding: 12 }}>
            <T v="bold" style={{ color: C.white, textAlign: 'center' }}>{dish.steps[step]}</T>
          </View>
        ) : (
          <View style={{ position: 'absolute', width: 76, height: 76, borderRadius: 38, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}>
            <Svg width={34} height={34} viewBox="0 0 24 24"><Path d="M7 4l14 8-14 8z" fill={C.white} /></Svg>
          </View>
        )}
      </Pressable>
      <View style={{ height: 5, borderRadius: 9, backgroundColor: '#0003', marginVertical: 10, overflow: 'hidden' }}>
        <View style={{ height: 5, width: `${progress}%`, backgroundColor: fg }} />
      </View>
      <View style={[s.row, { justifyContent: 'space-between', flexWrap: 'nowrap' }]}>
        <View style={{ flexShrink: 1 }}><SourceTag dish={dish} /></View>
        <More onPress={() => menu({ type: 'dish', id: dish.id, authorId: dish.author_id, author, photo: dish.photo_path })} />
      </View>
      <T v="h1" style={{ color: fg, marginTop: 2 }}>{dish.name}</T>
      <T style={{ color: fg }}>
        {author}. {dish.minutes} min. Made {madeCount(dish)} {madeCount(dish) === 1 ? 'time' : 'times'}.
      </T>
      <View style={[s.row, { marginTop: 14, flexWrap: 'nowrap' }]}>
        <Btn grow label="Cook this" color={bg === C.mustard ? C.red : C.mustard}
          onPress={() => router.push({ pathname: '/dish/[id]', params: { id: dish.id } })} />
        <Btn label={saved ? 'Saved' : 'Save'} color={C.white} selected={saved}
          onPress={gate(() => { if (!save.isPending) save.mutate({ id: dish.id, on: !saved }); })} />
      </View>
    </View>
  );
}
