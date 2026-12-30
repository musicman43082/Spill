import { requireOptionalNativeModule } from 'expo';
import * as Speech from 'expo-speech';
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { newWords, parseCommand, parseInterruption } from './cook';

// Expo Go does not include speech recognition, and importing it there would crash. Buttons still work without it.
const mic: typeof ExpoSpeechRecognitionModule | null = requireOptionalNativeModule('ExpoSpeechRecognition')
  ? require('expo-speech-recognition').ExpoSpeechRecognitionModule
  : null;

const PHRASES = ['next', 'next step', 'back', 'go back', 'stop', 'repeat', 'start the timer', 'cancel the timer',
  'how much', 'how long is left', 'sous chef'];
/** Act once the words stop changing, because in a noisy kitchen the phone may never hear silence. */
const SETTLE_MS = 900;
/** Quicker for commands that are already complete, such as "next". */
const QUICK_MS = 450;
const RESTART_MS = 300;
/** The last of its own words can arrive a moment after it stops talking. */
const ECHO_MS = 500;

/**
 * iOS mutes ordinary app sound when the phone is on silent. Playback audio, as podcast apps use, is still heard,
 * and turns music down while it talks. Once the microphone has started, its own audio mode is heard too.
 */
function playAloud(on: boolean) {
  if (!mic || Platform.OS !== 'ios') return;
  try {
    if (on) mic.setCategoryIOS({ category: 'playback', categoryOptions: ['duckOthers'], mode: 'spokenAudio' });
    mic.setAudioSessionActiveIOS(on, { notifyOthersOnDeactivation: true });
  } catch {
    // Sound is a bonus here: the step is always on screen.
  }
}

export type VoiceState = 'off' | 'listening' | 'speaking';

/**
 * Hands-free voice. The microphone stays open while it talks, so "stop", "next" and "back" can interrupt.
 * Two things keep it from answering itself: the phone filters out its own sound, and `parseInterruption`
 * ignores the words being spoken. Uses on-device recognition when the phone supports it.
 */
export function useVoice(onHeard: (text: string) => void) {
  const [on, setOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const heard = useRef(onHeard);
  useEffect(() => { heard.current = onHeard; });

  // The microphone reports back at any time, so its state lives here rather than in React state.
  const live = useRef({
    want: false, // hands-free is on
    active: false, // the microphone is starting or running
    ready: false, // it has started, and its results belong to the current phrase
    speech: 0, // which speech is current; older ones are ignored
    saying: '', // the words being spoken, or just spoken
    text: '', // everything heard since the microphone started
    before: '', // the part of that already dealt with
    failures: 0,
    settle: undefined as ReturnType<typeof setTimeout> | undefined,
    restart: undefined as ReturnType<typeof setTimeout> | undefined,
    talk: undefined as ReturnType<typeof setTimeout> | undefined,
    whenReady: undefined as (() => void) | undefined, // speech waiting for the microphone to open
    echo: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current;

  const listen = useCallback((delay = RESTART_MS) => {
    clearTimeout(live.restart);
    live.restart = setTimeout(() => {
      if (!mic || !live.want || live.active || AppState.currentState === 'background') return;
      live.active = true;
      live.text = '';
      live.before = '';
      try {
        mic.start({
          lang: 'en-US', interimResults: true, maxAlternatives: 1,
          continuous: true, // Otherwise it stops after 3 quiet seconds, and misses words while restarting.
          contextualStrings: PHRASES, requiresOnDeviceRecognition: mic.supportsOnDeviceRecognition(),
          iosTaskHint: 'confirmation', iosVoiceProcessingEnabled: true,
          iosCategory: { category: 'playAndRecord', categoryOptions: ['defaultToSpeaker', 'allowBluetooth'], mode: 'default' },
        });
      } catch {
        live.active = false;
        live.want = false;
        setOn(false);
        setProblem('Voice is not working on this phone right now. The buttons still work.');
      }
    }, delay);
  }, [live]);

  /** Closes the microphone. If hands-free is still on, it opens again with a clean slate. */
  const closeMic = useCallback(() => {
    clearTimeout(live.settle);
    clearTimeout(live.restart);
    live.ready = false;
    live.text = '';
    live.before = '';
    if (live.active) mic?.abort();
  }, [live]);

  const doneTalking = useCallback(() => {
    setSpeaking(false);
    clearTimeout(live.echo);
    live.echo = setTimeout(() => {
      live.saying = '';
      live.before = live.text;
      if (!live.want) playAloud(false); // Give music its volume back.
    }, ECHO_MS);
  }, [live]);

  const hush = useCallback(() => {
    live.speech += 1; // Anything the old speech reports from now on is ignored.
    clearTimeout(live.talk);
    live.whenReady = undefined;
    Speech.stop();
    doneTalking();
  }, [doneTalking, live]);

  const say = useCallback((text: string) => {
    const id = ++live.speech;
    clearTimeout(live.talk);
    clearTimeout(live.echo);
    Speech.stop();
    live.saying = text;
    setSpeaking(true);
    const finished = () => { if (id === live.speech) doneTalking(); };
    const speak = () => {
      if (!live.want) playAloud(true);
      Speech.speak(text, { language: 'en-US', onDone: finished, onStopped: finished, onError: finished });
    };
    // Opening or closing the microphone changes the phone's audio mode, so let that finish first.
    const settled = live.want ? live.ready : !live.active;
    live.talk = setTimeout(speak, settled ? 50 : live.want ? 1500 : RESTART_MS);
    live.whenReady = settled || !live.want ? undefined : () => {
      clearTimeout(live.talk);
      live.talk = setTimeout(speak, 50);
    };
  }, [doneTalking, live]);

  const turnOff = useCallback(() => {
    live.want = false;
    setOn(false);
    closeMic();
  }, [closeMic, live]);

  /** Asks for permission the first time. Returns whether voice is now on. */
  const turnOn = useCallback(async () => {
    setProblem(null);
    if (!mic) {
      setProblem('Voice needs the TestFlight version of SpillSauce. The buttons still work.');
      return false;
    }
    const { granted } = await mic.requestPermissionsAsync();
    if (!granted) {
      setProblem('To use your voice, allow Microphone and Speech Recognition for SpillSauce in Settings.');
      return false;
    }
    live.want = true;
    live.failures = 0;
    setOn(true);
    listen(0);
    return true;
  }, [listen, live]);

  useEffect(() => {
    const use = (text: string, final: boolean) => {
      clearTimeout(live.settle);
      if (!text || !live.want) return;
      if (final && !parseCommand(text)) {
        live.text = ''; // Just chatter. The phone starts a new sentence by itself.
        live.before = '';
      } else closeMic(); // Cut this sentence off here, so it can't be acted on twice.
      heard.current(text);
    };
    const subs = mic ? [
      mic.addListener('start', () => {
        live.ready = true;
        live.whenReady?.();
        live.whenReady = undefined;
      }),
      mic.addListener('result', ({ results, isFinal }) => {
        if (!live.ready || !live.want) return;
        const all = results[0]?.transcript.trim() ?? '';
        live.failures = 0;
        if (live.saying) {
          live.text = isFinal ? '' : all;
          const command = parseInterruption(all, live.saying);
          if (command) use(command === 'quiet' ? 'stop listening' : command, false);
          return;
        }
        if (all && all !== live.text) {
          live.text = all;
          const text = newWords(live.before, all);
          const type = parseCommand(text)?.type;
          const quick = type === 'next' || type === 'back' || type === 'repeat' || type === 'stop';
          clearTimeout(live.settle);
          live.settle = setTimeout(() => use(text, false), quick ? QUICK_MS : SETTLE_MS);
        }
        if (isFinal) use(newWords(live.before, all), true);
      }),
      mic.addListener('error', ({ error }) => {
        if (error === 'aborted' || error === 'no-speech' || error === 'speech-timeout') return;
        live.failures += 1;
        const refused = error === 'not-allowed' || error === 'service-not-allowed' || error === 'language-not-supported';
        if (refused || live.failures >= 5) {
          turnOff();
          setProblem(`Voice stopped working (${error}). Tap to try again, or use the buttons.`);
        }
      }),
      mic.addListener('end', () => {
        live.active = false;
        live.ready = false;
        listen(live.failures ? RESTART_MS * 3 * live.failures : 80);
      }),
    ] : [];
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'background') { hush(); closeMic(); }
      if (state === 'active') listen();
    });
    return () => {
      subs.forEach((s) => s.remove());
      app.remove();
      live.want = false;
      live.active = false;
      live.speech += 1;
      live.whenReady = undefined;
      [live.settle, live.restart, live.talk, live.echo].forEach(clearTimeout);
      mic?.abort();
      Speech.stop();
      setTimeout(() => playAloud(false), RESTART_MS);
    };
  }, [closeMic, hush, listen, live, turnOff]);

  const state: VoiceState = speaking ? 'speaking' : on ? 'listening' : 'off';
  return { on, state, problem, say, hush, turnOn, turnOff };
}
