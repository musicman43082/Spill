import { requireOptionalNativeModule } from 'expo';
import * as Speech from 'expo-speech';
import type { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

// Expo Go does not include speech recognition, and importing it there would crash. Buttons still work without it.
const mic: typeof ExpoSpeechRecognitionModule | null = requireOptionalNativeModule('ExpoSpeechRecognition')
  ? require('expo-speech-recognition').ExpoSpeechRecognitionModule
  : null;

const PHRASES = ['next', 'next step', 'go back', 'repeat', 'start the timer', 'cancel the timer', 'how much', 'how long is left', 'sous chef'];
/** Act once the words stop changing, because in a noisy kitchen the phone may never hear silence. */
const SETTLE_MS = 900;
const RESTART_MS = 300;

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
 * Hands-free voice. Listens for one short phrase at a time, and stops listening while it talks
 * so it never answers itself. Uses on-device recognition when the phone supports it.
 */
export function useVoice(onHeard: (text: string) => void) {
  const [on, setOn] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const heard = useRef(onHeard);
  useEffect(() => { heard.current = onHeard; });

  // The microphone reports back at any time, so its state lives here rather than in React state.
  const live = useRef({
    want: false, active: false, talking: false, micAudio: false, speech: 0, failures: 0, text: '',
    settle: undefined as ReturnType<typeof setTimeout> | undefined,
    restart: undefined as ReturnType<typeof setTimeout> | undefined,
    talk: undefined as ReturnType<typeof setTimeout> | undefined,
  }).current;

  const listen = useCallback((delay = RESTART_MS) => {
    clearTimeout(live.restart);
    live.restart = setTimeout(() => {
      if (!mic || !live.want || live.active || live.talking || AppState.currentState === 'background') return;
      live.active = true;
      live.text = '';
      try {
        mic.start({
          lang: 'en-US', interimResults: true, maxAlternatives: 1, continuous: false,
          contextualStrings: PHRASES, requiresOnDeviceRecognition: mic.supportsOnDeviceRecognition(),
          iosTaskHint: 'confirmation',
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

  const pause = useCallback(() => {
    clearTimeout(live.settle);
    clearTimeout(live.restart);
    live.text = '';
    if (live.active) mic?.abort();
  }, [live]);

  const hush = useCallback(() => {
    live.speech += 1; // Anything the old speech reports from now on is ignored.
    clearTimeout(live.talk);
    live.talking = false;
    setSpeaking(false);
    Speech.stop();
    if (live.want) listen();
    else live.talk = setTimeout(() => playAloud(false), RESTART_MS); // Give music its volume back.
  }, [listen, live]);

  const say = useCallback((text: string) => {
    const id = ++live.speech;
    clearTimeout(live.talk);
    Speech.stop();
    live.talking = true;
    setSpeaking(true);
    const wait = live.active ? RESTART_MS : 50; // Let the microphone close first.
    pause();
    const finished = () => {
      if (id !== live.speech) return;
      live.talking = false;
      setSpeaking(false);
      if (live.want) listen();
      else playAloud(false);
    };
    live.talk = setTimeout(() => {
      // The first words of hands-free come before the microphone has set its own audio mode.
      if (!live.want || !live.micAudio) {
        playAloud(true);
        live.micAudio = false;
      }
      Speech.speak(text, { language: 'en-US', onDone: finished, onStopped: finished, onError: finished });
    }, wait);
  }, [listen, live, pause]);

  const turnOff = useCallback(() => {
    live.want = false;
    setOn(false);
    pause();
  }, [live, pause]);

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
    return true;
  }, [live]);

  useEffect(() => {
    const use = () => {
      clearTimeout(live.settle);
      const text = live.text.trim();
      live.text = '';
      if (!text || live.talking || !live.want) return;
      heard.current(text);
      if (live.active) mic?.abort(); // Start clean for the next phrase.
    };
    const subs = mic ? [
      mic.addListener('result', ({ results, isFinal }) => {
        if (live.talking || !live.want) return;
        const text = results[0]?.transcript ?? '';
        live.failures = 0;
        if (text && text !== live.text) {
          live.text = text;
          clearTimeout(live.settle);
          live.settle = setTimeout(use, SETTLE_MS);
        }
        if (isFinal) use();
      }),
      mic.addListener('error', ({ error }) => {
        if (error === 'aborted' || error === 'no-speech' || error === 'speech-timeout') return;
        live.failures += 1;
        const refused = error === 'not-allowed' || error === 'service-not-allowed' || error === 'language-not-supported';
        if (refused || live.failures >= 5) {
          turnOff();
          setProblem('Voice stopped working. Tap to try again, or use the buttons.');
        }
      }),
      mic.addListener('start', () => { live.micAudio = true; }),
      mic.addListener('end', () => {
        live.active = false;
        listen(RESTART_MS * (1 + live.failures * 3));
      }),
    ] : [];
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'background') { hush(); pause(); }
      if (state === 'active') listen();
    });
    return () => {
      subs.forEach((s) => s.remove());
      app.remove();
      live.want = false;
      live.active = false;
      live.speech += 1;
      [live.settle, live.restart, live.talk].forEach(clearTimeout);
      mic?.abort();
      Speech.stop();
      setTimeout(() => playAloud(false), RESTART_MS);
    };
  }, [hush, listen, live, pause, turnOff]);

  const state: VoiceState = speaking ? 'speaking' : on ? 'listening' : 'off';
  return { on, state, problem, say, hush, turnOn, turnOff };
}
