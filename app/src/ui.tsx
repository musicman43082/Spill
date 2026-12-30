import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type TextProps,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { art } from './art';
import { authorName, type Dish, type Make, type Photo, photoUrl, showError, pickPhoto } from './api';
import { pickIndex } from './logic';

export const C = {
  red: '#ba0c2f', // scarlet
  gray: '#a7b1b7',
  ink: '#212529',
  light: '#e9edef', // soft gray, for quiet buttons and panels
  mid: '#545d64', // small text
  white: '#ffffff',
};

const text = StyleSheet.create({
  body: { fontFamily: 'Figtree', fontSize: 16, lineHeight: 23, color: C.ink },
  bold: { fontFamily: 'FigtreeBold', fontSize: 16, lineHeight: 23, color: C.ink },
  small: { fontFamily: 'Figtree', fontSize: 14, lineHeight: 20, color: C.mid },
  h1: { fontFamily: 'Shrikhand', fontSize: 34, lineHeight: 42, color: C.ink },
  h2: { fontFamily: 'Shrikhand', fontSize: 23, lineHeight: 31, color: C.ink },
});

export function T({ v = 'body', style, ...rest }: TextProps & { v?: keyof typeof text }) {
  const heading = v === 'h1' || v === 'h2';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      maxFontSizeMultiplier={heading ? 1.3 : 1.8}
      {...rest}
      style={[text[v], style]}
    />
  );
}

type BtnProps = {
  label: string;
  onPress: () => void;
  busy?: boolean;
  color?: string;
  selected?: boolean;
  grow?: boolean;
  outline?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};
export function Btn({ label, onPress, busy, color = C.red, selected, grow, outline, testID, style }: BtnProps) {
  const bg = selected ? C.ink : color;
  return (
    <Pressable
      testID={testID ?? `btn-${label.toLowerCase().replace(/ /g, '-')}`}
      accessibilityRole="button"
      accessibilityState={selected === undefined ? undefined : { selected }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: pressed || busy ? 0.75 : 1 },
        grow && { flex: 1 },
        outline && { borderWidth: 2, borderColor: C.ink },
        style,
      ]}>
      <T v="bold" style={{ color: bg === C.red || bg === C.ink ? C.white : C.ink, textAlign: 'center' }}>
        {busy ? 'One moment…' : label}
      </T>
    </Pressable>
  );
}

const PALETTE = [
  { bg: C.red, fg: C.white },
  { bg: C.gray, fg: C.ink },
  { bg: '#3f474d', fg: C.white },
  { bg: '#d5dbde', fg: C.ink },
];
const ART_COLOR: Record<string, number> = { pasta: 0, dumpling: 1, sandwich: 2, pie: 3 };
export const dishColor = (d: { id: string; art: string | null }) =>
  PALETTE[ART_COLOR[d.art ?? ''] ?? pickIndex(d.id, PALETTE.length)];

const DROP =
  '<svg viewBox="0 0 400 400"><circle cx="200" cy="200" r="150" fill="#fff"/><path d="M200 100C200 100 272 190 272 238A72 72 0 0 1 128 238C128 190 200 100 200 100Z" fill="#ba0c2f"/><path d="M156 242A44 44 0 0 0 188 282" stroke="#fff" stroke-width="13" stroke-linecap="round" fill="none"/></svg>';

type PicProps = { photo?: string | null; art?: string | null; label: string };
/** A real photo if there is one, then sample art, then a plain sauce drop. */
export const Pic = ({ photo, art: name, label }: PicProps) =>
  photo ? (
    <Image source={{ uri: photoUrl(photo) }} resizeMode="cover" accessibilityLabel={`Photo of ${label}`}
      style={{ width: '100%', height: '100%' }} />
  ) : (
    <SvgXml xml={art[name ?? ''] ?? DROP} width="100%" height="100%" />
  );

export function Tag({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return (
    <View style={[s.tag, dark && { backgroundColor: C.ink }]}>
      <T v="bold" style={{ fontSize: 13, lineHeight: 18, color: dark ? C.white : C.ink }}>
        {children}
      </T>
    </View>
  );
}

export const SourceTag = ({ dish }: { dish: Dish }) => {
  if (dish.is_official) return <Tag dark>Official recipe</Tag>;
  return <Tag>{dish.inspired_by ? `Unofficial, inspired by ${dish.inspired_by}` : 'Home recipe'}</Tag>;
};

export function Header({ title, sub }: { title: string; sub: string }) {
  const { top } = useSafeAreaInsets();
  return (
    <View>
      <View style={{ backgroundColor: C.red, paddingTop: top + 14, paddingHorizontal: 18 }}>
        <T v="h1" style={{ color: C.white }}>{title}</T>
        <T style={{ color: C.white }}>{sub}</T>
      </View>
      <Svg width="100%" height={46} viewBox="0 0 400 46" preserveAspectRatio="none">
        <Path
          fill={C.red}
          d="M0 0H400V12C384 12 386 34 372 34S362 12 344 12H300C282 12 286 45 268 45S256 12 238 12H190C174 12 176 28 162 28S152 12 134 12H96C78 12 82 40 64 40S52 12 34 12H0Z"
        />
      </Svg>
    </View>
  );
}

export function MakeRow({ make, showDish, onMore }: { make: Make; showDish?: boolean; onMore?: () => void }) {
  const dish = make.dish?.name ?? 'a dish';
  return (
    <View style={s.make}>
      <View style={s.thumb}>
        <Pic photo={make.photo_path} art={make.dish?.art} label={dish} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={s.row}>
          <T v="bold">{showDish ? dish : authorName(make.author)}</T>
          <Tag>{make.outcome}</Tag>
        </View>
        {!!make.note && <T>{make.note}</T>}
      </View>
      {onMore && <More onPress={onMore} />}
    </View>
  );
}

export const More = ({ onPress, color = C.ink }: { onPress: () => void; color?: string }) => (
  <Pressable testID="more" accessibilityRole="button" accessibilityLabel="More options" onPress={onPress}
    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
    <T v="bold" style={{ color }}>•••</T>
  </Pressable>
);

export function Field({ label, hint, style, ...rest }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T v="bold">{label}</T>
      {hint && <T v="small">{hint}</T>}
      <TextInput testID={`field-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`} accessibilityLabel={label}
        placeholderTextColor={C.mid} {...rest}
        style={[s.input, rest.multiline && { minHeight: 110, textAlignVertical: 'top' }, style]} />
    </View>
  );
}

export function PhotoPicker({ photo, onPick }: { photo: Photo | null; onPick: (p: Photo) => void }) {
  const pick = () => pickPhoto().then((p) => p && onPick(p), showError);
  return (
    <Pressable testID="photo" accessibilityRole="button" onPress={pick}
      accessibilityLabel={photo ? 'Change your photo' : 'Add your photo'} style={s.photo}>
      {photo
        ? <Image source={{ uri: photo.uri }} style={{ width: '100%', height: '100%' }} />
        : <T v="bold">Add your photo</T>}
    </Pressable>
  );
}

/** Loading and error states for a query. Returns null once there is something to show. */
export function Waiting({ query }: { query: { isPending: boolean; isError: boolean; refetch: () => void } }) {
  if (query.isError) {
    return (
      <Empty>
        <T>Could not load this. Check your connection.</T>
        <Btn label="Try again" onPress={() => query.refetch()} />
      </Empty>
    );
  }
  return query.isPending ? <ActivityIndicator color={C.red} style={{ margin: 32 }} /> : null;
}

/** Tabs stay mounted, so only the one on screen may set the clock colour. */
export const Bar = ({ style }: { style: 'light' | 'dark' }) => (useIsFocused() ? <StatusBar style={style} /> : null);

export function Empty({ children }: { children: ReactNode }) {
  return <View style={s.empty}>{children}</View>;
}

export const s = StyleSheet.create({
  btn: { minHeight: 48, borderRadius: 99, paddingHorizontal: 20, paddingVertical: 10, justifyContent: 'center' },
  tag: {
    alignSelf: 'flex-start', borderRadius: 99, borderWidth: 2, borderColor: C.ink,
    backgroundColor: C.white, paddingHorizontal: 11, paddingVertical: 2,
  },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  pad: { paddingHorizontal: 18, paddingBottom: 36 },
  h2: { marginTop: 28, marginBottom: 8 },
  make: { flexDirection: 'row', gap: 14, paddingVertical: 12, alignItems: 'center' },
  thumb: { width: 84, height: 84, borderRadius: 20, overflow: 'hidden', backgroundColor: C.gray },
  empty: { backgroundColor: C.light, borderRadius: 20, padding: 18, gap: 12, alignItems: 'flex-start' },
  photo: {
    height: 210, borderRadius: 24, borderWidth: 3, borderStyle: 'dashed', borderColor: C.red,
    backgroundColor: C.light, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
  },
  input: {
    minHeight: 50, borderWidth: 2, borderColor: C.ink, borderRadius: 14, backgroundColor: C.white,
    paddingHorizontal: 14, paddingVertical: 12, fontFamily: 'Figtree', fontSize: 16, color: C.ink,
  },
});
