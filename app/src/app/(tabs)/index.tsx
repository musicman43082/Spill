import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, FlatList, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import {
  authorName, type Dish, type Feature, madeCount, setSaved, useAction, useDishes, useFeature, usePostMenu, useSaved, useSections,
} from '../../api';
import { useAuth } from '../../auth';
import { Bar, Btn, C, dishColor, Empty, More, Pic, s, SourceTag, T, Tag, Waiting } from '../../ui';

const STEP_MS = 3200;

export default function Feed() {
  const [height, setHeight] = useState(0);
  const [playing, setPlaying] = useState<string | null>(null);
  const [section, setSection] = useState<string | null>(null);
  const { top } = useSafeAreaInsets();
  const sections = useSections();
  const feature = useFeature().data;
  const dishes = useDishes(section);
  const saved = useSaved();
  const { gate } = useAuth();
  const client = useQueryClient();
  const stop = useCallback(() => setPlaying(null), []);
  useFocusEffect(useCallback(() => stop, [stop]));

  // The weekly feature takes the first screen, in "All" and in its own section.
  const first = feature && (!section || feature.dish.section === section) ? feature : null;
  const items = dishes.data && [...(first ? [first.dish] : []), ...dishes.data.filter((d) => d.id !== first?.dish.id)];
  const pick = (slug: string | null) => {
    stop();
    setSection(slug);
  };

  return (
    <View style={{ flex: 1, paddingTop: top }}>
      <Bar style="dark" />
      <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 18, paddingTop: 4 }]}>
        <T v="h2" style={{ color: C.red }}>SpillSauce</T>
        <Btn label="Share a recipe" onPress={gate(() => router.push('/new-dish'))}
          style={{ minHeight: 44, paddingHorizontal: 14 }} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 18, paddingVertical: 8 }}>
        {[{ slug: null, name: 'All' }, ...(sections.data ?? [])].map(({ slug, name }) => (
          <Btn key={slug ?? 'all'} outline label={name} color={C.white} selected={section === slug}
            onPress={() => pick(slug)} style={{ minHeight: 44, paddingHorizontal: 16, paddingVertical: 6 }} />
        ))}
      </ScrollView>
      <View style={{ flex: 1 }} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        {!items?.length && (
          <View style={{ flex: 1, justifyContent: 'center', padding: 18, gap: 16 }}>
            <Waiting query={dishes} />
            {dishes.isSuccess && (
              <Empty>
                <T>{section ? 'Nothing in this section yet. Go first.' : 'No dishes yet. Yours could be the first in Columbus.'}</T>
                <Btn label="Share a recipe" onPress={gate(() => router.push('/new-dish'))} />
              </Empty>
            )}
          </View>
        )}
        {height > 0 && !!items?.length && (
          <FlatList
            key={section ?? 'all'}
            data={items}
            onRefresh={() => { client.invalidateQueries(); }}
            refreshing={dishes.isRefetching}
            keyExtractor={(d) => d.id}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={stop}
            getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
            renderItem={({ item }) => (
              <Card
                dish={item}
                feature={item.id === first?.dish.id ? first : null}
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
    </View>
  );
}

type CardProps = { dish: Dish; feature: Feature | null; height: number; saved: boolean; playing: boolean; onToggle: () => void; onEnd: () => void };
function Card({ dish, feature, height, saved, playing, onToggle, onEnd }: CardProps) {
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
    <View style={{ height, backgroundColor: bg, paddingTop: 8, paddingHorizontal: 18, paddingBottom: 18, overflow: 'hidden' }}>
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
        <View style={{ flexShrink: 1 }}>{feature ? <Tag dark>{feature.label}</Tag> : <SourceTag dish={dish} />}</View>
        <More color={fg} onPress={() => menu({ type: 'dish', id: dish.id, authorId: dish.author_id, author, photo: dish.photo_path })} />
      </View>
      <T v="h1" style={{ color: fg, marginTop: 2 }}>{dish.name}</T>
      <T style={{ color: fg }}>
        {feature ? feature.prompt : `${author.replace(/\.$/, '')}. ${dish.minutes} min.`} Made {madeCount(dish)} {madeCount(dish) === 1 ? 'time' : 'times'}.
      </T>
      <View style={[s.row, { marginTop: 14, flexWrap: 'nowrap' }]}>
        <Btn grow label="Cook this" color={bg === C.red ? C.white : C.red}
          onPress={() => router.push({ pathname: '/dish/[id]', params: { id: dish.id } })} />
        {feature ? (
          <Btn label="I made this" color={bg === C.red ? C.gray : C.white}
            onPress={() => router.push({ pathname: '/made', params: { dish: dish.id } })} />
        ) : (
          <Btn label={saved ? 'Saved' : 'Save'} color={bg === C.red ? C.gray : C.white} selected={saved}
            onPress={gate(() => { if (!save.isPending) save.mutate({ id: dish.id, on: !saved }); })} />
        )}
      </View>
    </View>
  );
}
