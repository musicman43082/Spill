import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Dish, showError, useDish } from '../../api';
import { clock, findTimers, matchIngredients, parseCommand, sayIngredient, sayTime } from '../../cook';
import { scaleQty } from '../../logic';
import { Bar, Btn, C, s, T, Waiting } from '../../ui';
import { useVoice } from '../../voice';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function CookScreen() {
  const { id, servings } = useLocalSearchParams<{ id: string; servings?: string }>();
  const query = useDish(id);
  if (!query.data?.steps.length) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
        <Waiting query={query} />
        {query.isSuccess && <T v="h2">This recipe is not here any more.</T>}
        <Btn label="Back" onPress={back} />
      </View>
    );
  }
  const wanted = Number(servings);
  return <Cook dish={query.data} servings={wanted >= 1 && wanted <= 24 ? wanted : query.data.serves} />;
}

type Timer = { id: number; step: number; endsAt: number };
const HELP = 'You can say: next, go back, repeat, start the timer, how long is left, or, how much butter.';

function Cook({ dish, servings }: { dish: Dish; servings: number }) {
  useKeepAwake();
  const { top, bottom } = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [timers, setTimers] = useState<Timer[]>([]);
  const [now, setNow] = useState(Date.now());
  const [showList, setShowList] = useState(false);
  const [heard, setHeard] = useState('');
  const announced = useRef<Record<number, number>>({});
  const voice = useVoice(onHeard);
  const { say, hush } = voice;

  const last = dish.steps.length - 1;
  const text = dish.steps[step];
  const found = findTimers(text);
  const ringing = timers.filter((t) => t.endsAt <= now);

  const read = (n: number) => say(`Step ${n + 1}. ${dish.steps[n]}`);

  function go(n: number) {
    if (n > last) return say('That was the last step. Say, I’m done, when it’s on the plate.');
    if (n < 0) return say('This is the first step.');
    setStep(n);
    if (voice.on) read(n);
    else hush();
  }

  function startTimer(seconds: number) {
    const at = Date.now();
    setNow(at);
    setTimers((all) => [...all, { id: at, step, endsAt: at + seconds * 1000 }]);
    if (voice.on) say(`${sayTime(seconds)}, starting now.`);
  }

  function clearTimers(which: Timer[]) {
    Vibration.cancel();
    setTimers((all) => all.filter((t) => !which.includes(t)));
  }

  function leave(then: () => void) {
    if (!timers.length) return then();
    Alert.alert('Timer still running', 'Leaving this screen stops your timers.', [
      { text: 'Keep cooking', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: then },
    ]);
  }
  const finish = () => leave(() => router.dismissTo({ pathname: '/made', params: { dish: dish.id } }));

  function onHeard(words: string) {
    setHeard(words);
    const command = parseCommand(words);
    if (!command) return;
    switch (command.type) {
      case 'next': return go(step + 1);
      case 'back': return go(step - 1);
      case 'repeat': return read(step);
      case 'step':
        return command.step >= 1 && command.step <= last + 1
          ? go(command.step - 1) : say(`This recipe has ${last + 1} steps.`);
      case 'startTimer': {
        // With no time given, use the longest one in this step: "30 seconds, then simmer 10 minutes".
        const seconds = command.seconds ?? Math.max(0, ...found.map((t) => t.seconds));
        return seconds ? startTimer(seconds) : say('This step has no time in it. Say, set a timer for 5 minutes.');
      }
      case 'cancelTimer':
        if (!timers.length) return say('There’s no timer running.');
        clearTimers(ringing.length ? ringing : timers);
        return say('Timer off.');
      case 'timeLeft': {
        const running = timers.filter((t) => t.endsAt > Date.now());
        return say(running.length
          ? running.map((t) => `${sayTime((t.endsAt - Date.now()) / 1000)} left on step ${t.step + 1}`).join('. ')
          : 'There’s no timer running.');
      }
      case 'howMuch': {
        const matches = matchIngredients(command.item, dish.ingredients);
        return say(matches.length
          ? matches.map((i) => sayIngredient(i, servings, dish.serves)).join('. And ')
          : `I don’t see ${command.item} in this recipe.`);
      }
      case 'ingredients':
        setShowList(true);
        return say(dish.ingredients.map((i) => sayIngredient(i, servings, dish.serves)).join('. '));
      case 'stop':
        hush();
        return ringing.length ? clearTimers(ringing) : undefined;
      case 'quiet':
        voice.turnOff();
        return say('Okay, I’ll stop listening.');
      case 'done': return finish();
      case 'help': return say(`I can’t help with that one yet. ${HELP}`);
    }
  }

  const running = timers.length > 0;
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(tick);
  }, [running]);

  // Buzz when a timer ends, and say so again every 20 seconds until it is stopped.
  useEffect(() => {
    for (const t of timers) {
      if (t.endsAt > now || now - (announced.current[t.id] ?? 0) < 20_000) continue;
      announced.current[t.id] = now;
      Vibration.vibrate([0, 700, 300, 700]);
      say(`Timer’s done for step ${t.step + 1}. Go check on it.`);
    }
  }, [now, say, timers]);
  useEffect(() => () => Vibration.cancel(), []);

  const toggleVoice = async () => {
    if (voice.on) return voice.turnOff();
    if (await voice.turnOn()) say(`I’m listening. Step ${step + 1}. ${text}`);
  };

  const status = voice.state === 'speaking' ? (voice.on ? 'Talking. Say “stop”, “next” or “back” any time' : 'Talking…')
    : voice.state === 'listening' ? (heard ? `Listening. I heard “${heard}”` : 'Listening. Try “next”, “back” or “repeat”')
    : 'Hands-free is off';

  return (
    <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom + 8, backgroundColor: C.white }}>
      <Bar style="dark" />
      <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 18, flexWrap: 'nowrap' }]}>
        <T v="bold" numberOfLines={1} style={{ flex: 1 }}>{dish.name}</T>
        <Btn label="Close" color={C.pink} onPress={() => leave(back)} />
      </View>
      <View style={{ height: 8, borderRadius: 4, marginHorizontal: 18, marginTop: 12, backgroundColor: C.pink }}
        accessibilityLabel={`Step ${step + 1} of ${last + 1}`}>
        <View style={{ height: 8, borderRadius: 4, width: `${((step + 1) / (last + 1)) * 100}%`, backgroundColor: C.red }} />
      </View>

      <ScrollView key={step} style={{ flex: 1 }} contentContainerStyle={{ padding: 18, gap: 18 }}>
        {timers.map((t) => {
          const over = t.endsAt <= now;
          return (
            <View key={t.id} style={[s.row, {
              flexWrap: 'nowrap', borderRadius: 20, padding: 14, backgroundColor: over ? C.red : C.mustard }]}>
              <T v="h2" style={{ flex: 1, color: over ? C.white : C.ink }}>
                {over ? 'Time’s up' : clock((t.endsAt - now) / 1000)}
              </T>
              <T style={{ color: over ? C.white : C.ink }}>Step {t.step + 1}</T>
              <Btn label={over ? 'Stop' : 'Cancel'} color={C.white} onPress={() => clearTimers([t])} />
            </View>
          );
        })}
        <T v="h2" style={{ color: C.red }}>Step {step + 1} of {last + 1}</T>
        <T style={{ fontFamily: 'FigtreeBold', fontSize: 26, lineHeight: 36 }}>{text}</T>
        <View style={s.row}>
          {found.map((t) => (
            <Btn key={t.seconds} label={`Start ${t.label} timer`} color={C.mustard} onPress={() => startTimer(t.seconds)} />
          ))}
          <Btn label={voice.state === 'speaking' ? 'Stop talking' : 'Read it to me'} color={C.pink}
            onPress={() => (voice.state === 'speaking' ? hush() : read(step))} />
          <Btn label="Ingredients" color={C.pink} selected={showList} onPress={() => setShowList(!showList)} />
        </View>
        {running && <T v="small">Keep SpillSauce open. Timers can’t ring while you’re in another app.</T>}
        {showList && (
          <View style={{ gap: 8 }}>
            <T v="bold">For {servings} {servings === 1 ? 'serving' : 'servings'}</T>
            {dish.ingredients.map((i, n) => (
              <View key={n} style={{ flexDirection: 'row', gap: 12 }}>
                <T style={{ flex: 1 }}>{i.item}</T>
                <T v="bold">{scaleQty(i.qty, servings, dish.serves)} {i.unit}</T>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <View style={{ paddingHorizontal: 18, paddingTop: 10, gap: 10 }}>
        <T v="small" numberOfLines={2} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>
          {voice.problem ?? status}
        </T>
        <Btn outline label={voice.on ? 'Turn off hands-free' : 'Go hands-free'} color={C.white} selected={voice.on}
          onPress={() => { toggleVoice().catch(showError); }} />
        <View style={[s.row, { flexWrap: 'nowrap' }]}>
          <Btn label="Back a step" color={C.pink} onPress={() => go(step - 1)}
            style={{ opacity: step ? 1 : 0.4 }} />
          {step < last
            ? <Btn grow label="Next step" onPress={() => go(step + 1)} />
            : <Btn grow label="Show it off" onPress={finish} />}
        </View>
      </View>
    </View>
  );
}
