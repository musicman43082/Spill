import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { addDish, type Photo, useAction } from '../api';
import { useAuth } from '../auth';
import { lines, parseIngredient } from '../logic';
import { Btn, C, Field, PhotoPicker, T } from '../ui';

const KEY = 'spill-the-sauce/recipe-draft';
const BLANK = { name: '', from: '', minutes: '', serves: '', allergens: '', ingredients: '', steps: '' };

export default function NewDish() {
  const { uid } = useAuth();
  const { request, name, place } = useLocalSearchParams<{ request?: string; name?: string; place?: string }>();
  const start = { ...BLANK, name: name ?? '', from: place ?? '' };
  const key = `${KEY}/${request ?? 'new'}`;
  const [form, setForm] = useState<typeof BLANK | null>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);

  // Half-typed recipes survive closing the app.
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((raw) => setForm({ ...start, ...(raw ? JSON.parse(raw) : {}) }))
      .catch(() => setForm(start));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const post = useAction(addDish, ({ id }) => {
    AsyncStorage.removeItem(key);
    router.dismissTo({ pathname: '/dish/[id]', params: { id } });
  });
  if (!form) return null;

  const field = (k: keyof typeof BLANK) => ({
    value: form[k],
    onChangeText: (text: string) => {
      const next = { ...form, [k]: text };
      setForm(next);
      AsyncStorage.setItem(key, JSON.stringify(next));
    },
  });

  const submit = () => {
    const [minutes, serves] = [Number(form.minutes), Number(form.serves)];
    const ingredients = lines(form.ingredients).map(parseIngredient);
    const steps = lines(form.steps);
    const whole = (n: number, max: number) => Number.isInteger(n) && n >= 1 && n <= max;
    const problem =
      form.name.trim().length < 2 ? 'Give your dish a name.'
      : !whole(minutes, 2880) ? 'Add the minutes it takes, as a whole number.'
      : !whole(serves, 24) ? 'Say how many it serves, from 1 to 24.'
      : form.allergens.trim().length < 2 ? 'List the allergens, or write None.'
      : !ingredients.length || ingredients.length > 60 ? 'Add 1 to 60 ingredients, one per line.'
      : !steps.length || steps.length > 40 ? 'Add 1 to 40 steps, one per line.'
      : null;
    if (problem) return Alert.alert('Almost there', problem);
    post.mutate({
      uid: uid!,
      photo,
      dish: {
        name: form.name.trim(), inspired_by: form.from.trim() || null, minutes, serves,
        allergens: form.allergens.trim(), ingredients, steps, request_id: request ?? null,
      },
    });
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ padding: 24, paddingBottom: 60, gap: 18 }}>
      <StatusBar style="light" />
      <View style={{ alignItems: 'flex-end' }}>
        <Btn label="Close" color={C.pink} onPress={() => router.back()} />
      </View>
      <T v="h1">Share a recipe</T>
      <PhotoPicker photo={photo} onPick={setPhoto} />
      <Field label="Dish name" maxLength={60} {...field('name')} />
      <Field label="Inspired by" hint="A restaurant or cook, if there is one. It will be marked unofficial." maxLength={60} {...field('from')} />
      <Field label="Minutes" keyboardType="number-pad" maxLength={4} {...field('minutes')} />
      <Field label="Serves" keyboardType="number-pad" maxLength={2} {...field('serves')} />
      <Field label="Allergens" hint="Nuts, milk, eggs, wheat, soy, fish, shellfish, sesame. Write None if there are none." maxLength={120} {...field('allergens')} />
      <Field label="Ingredients" hint="One per line, amount first." placeholder={'12 oz rigatoni\n1 1/2 cups cream'} multiline {...field('ingredients')} />
      <Field label="Method" hint="One step per line, in your own words." multiline {...field('steps')} />
      <Btn label="Post recipe" busy={post.isPending} onPress={submit} style={{ minHeight: 56 }} />
    </ScrollView>
  );
}
