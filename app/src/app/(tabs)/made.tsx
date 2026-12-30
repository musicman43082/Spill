import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { addMake, type Photo, useAction, useDish, useDishes, useSaved } from '../../api';
import { useAuth } from '../../auth';
import { OUTCOMES } from '../../logic';
import { Bar, Btn, C, Field, Header, PhotoPicker, s, T, Waiting } from '../../ui';

export default function Made() {
  const { uid, gate } = useAuth();
  const { dish: chosen = '' } = useLocalSearchParams<{ dish?: string }>();
  const dishes = useDishes();
  const saved = useSaved();
  const current = useDish(chosen || '00000000-0000-0000-0000-000000000000').data;
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [outcome, setOutcome] = useState(OUTCOMES[0]);
  const [note, setNote] = useState('');

  const post = useAction(addMake, () => {
    setPhoto(null);
    setOutcome(OUTCOMES[0]);
    setNote('');
    router.push({ pathname: '/dish/[id]', params: { id: chosen } });
  });
  const submit = gate(() => {
    if (!chosen) Alert.alert('Which dish?', 'Pick the dish you made.');
    else post.mutate({ uid: uid!, make: { dish_id: chosen, outcome, note: note.trim() }, photo });
  });

  // The chosen dish first, then saved ones, then the newest.
  const all = [current, ...(saved.data ?? []), ...(dishes.data ?? [])].flatMap((d) => d ?? []);
  const choices = [...new Map(all.map((d) => [d.id, d])).values()].slice(0, 8);

  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Bar style="light" />
      <Header title="I made this" sub="Pretty or messy, show Columbus what you cooked." />
      <View style={[s.pad, { gap: 12 }]}>
        <PhotoPicker photo={photo} onPick={setPhoto} />

        <T v="bold">What did you make?</T>
        <Waiting query={dishes} />
        <View style={s.row}>
          {choices.map((d) => (
            <Btn key={d.id} outline label={d.name} color={C.white} selected={chosen === d.id}
              onPress={() => router.setParams({ dish: d.id })} />
          ))}
        </View>

        <T v="bold">How did it go?</T>
        <View style={s.row}>
          {OUTCOMES.map((o) => (
            <Btn key={o} outline label={o} color={C.white} selected={outcome === o} onPress={() => setOutcome(o)} />
          ))}
        </View>

        <Field label={current?.section === 'sauces' ? 'What did you spill it on?' : 'Any tips for the next cook?'}
          placeholder={current?.section === 'sauces' ? 'Fries, wings, eggs…' : 'What would you change?'} multiline maxLength={200}
          value={note} onChangeText={setNote} />
        <Btn label="Post it" busy={post.isPending} onPress={submit} style={{ minHeight: 56 }} />
      </View>
    </ScrollView>
  );
}
