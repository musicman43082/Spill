// What the sous chef understands. No React Native imports, so it runs under `node --test`.
import { type Ingredient, scaleQty } from './logic.ts';

export type Command =
  | { type: 'next' | 'back' | 'repeat' | 'cancelTimer' | 'timeLeft' | 'ingredients' | 'stop' | 'quiet' | 'done' | 'help' }
  | { type: 'step'; step: number }
  | { type: 'startTimer'; seconds: number | null }
  | { type: 'howMuch'; item: string };

const WORDS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'.split(' ');
const TENS: Record<string, string> = { twenty: '20', thirty: '30', forty: '40', fifty: '50', sixty: '60', ninety: '90' };
const SECONDS: Record<string, number> = { second: 1, minute: 60, hour: 3600 };

const digits = (text: string) =>
  text.replace(/\b(twenty|thirty|forty|fifty)[ -](one|two|three|four|five|six|seven|eight|nine)\b/g,
    (_, t, o) => String(+TENS[t] + WORDS.indexOf(o)))
    .replace(/[a-z]+/g, (w) => TENS[w] ?? (WORDS.includes(w) ? String(WORDS.indexOf(w)) : w));

/** Times worth a timer in a recipe step. "9 to 11 minutes" uses 9, so nothing burns. Skips "every 10 minutes". */
export function findTimers(step: string): { seconds: number; label: string }[] {
  const found = [...step.matchAll(
    /(\bevery\s+)?\b(\d+(?:\.\d+)?)(?:\s*(?:to|-|–)\s*\d+(?:\.\d+)?)?\s*(?:more\s+)?(second|minute|hour)s?\b/gi)]
    .filter((m) => !m[1])
    .map((m) => ({ seconds: Math.round(+m[2] * SECONDS[m[3].toLowerCase()]), label: `${m[2]}-${m[3].toLowerCase()}` }))
    .filter((t) => t.seconds > 0);
  return found.filter((t, i) => found.findIndex((o) => o.seconds === t.seconds) === i);
}

/** "1 hour and 30 minutes" -> 5400. Null if no time was said. */
function spokenSeconds(text: string): number | null {
  const plain = text.replace(/\bhalf an hour\b/g, '30 minutes').replace(/\ban? (second|minute|hour)\b/g, '1 $1');
  let total = 0;
  for (const m of plain.matchAll(/(\d+(?:\.\d+)?) (second|minute|hour)s?( and a half)?/g)) {
    total += (+m[1] + (m[3] ? 0.5 : 0)) * SECONDS[m[2]];
  }
  return total > 0 && total <= 86_400 ? Math.round(total) : null;
}

const plainWords = (text: string) =>
  text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);

/**
 * Finds a command said over the sous chef's own voice. The microphone may pick that voice up too, so words
 * it is saying right now don't count. Only commands that make sense as an interruption are accepted.
 */
export function parseInterruption(heard: string, speaking: string): 'stop' | 'next' | 'back' | 'repeat' | 'quiet' | null {
  const own = new Set(plainWords(speaking));
  const fresh = plainWords(heard).filter((w) => !own.has(w));
  if (fresh.length <= 5) {
    for (const size of [3, 2, 1]) {
      const type = fresh.length >= size ? parseCommand(fresh.slice(-size).join(' '))?.type : undefined;
      if (type === 'next' || type === 'back' || type === 'repeat' || type === 'quiet') return type;
      if (type === 'stop' || type === 'cancelTimer') return 'stop';
    }
  }
  return fresh.includes('stop') ? 'stop' : null;
}

/** What was said since `before` was heard. The phone keeps adding to one long sentence, or starts a new one. */
export function newWords(before: string, now: string): string {
  const [old, all] = [plainWords(before), now.trim().split(/\s+/)];
  return old.length && all.length >= old.length && plainWords(now)[0] === old[0] ? all.slice(old.length).join(' ') : now.trim();
}

/** Turns what was heard into a command. Null means "not for me": long chatter, or nothing we know. */
export function parseCommand(heard: string): Command | null {
  let text = digits(heard.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9. ]|\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim());
  const called = /^(?:(?:hey|ok|okay|yes|yo) )?(?:sous |sue )?chef\b ?/.exec(text);
  if (called) text = text.slice(called[0].length);
  text = text.replace(/^(?:please|ok|okay) (?=.)/, '').replace(/ (?:please|chef|thanks)$/, '');
  if (!called && text.split(' ').length > 9) return null;

  const is = (pattern: string) => new RegExp(`^(?:${pattern})$`).test(text);
  if (is('(?:go to )?(?:the )?next(?: step| one)?|keep going|continue|move on|whats next|what is next')) return { type: 'next' };
  if (is('(?:go )?back(?: a step| 1 step)?|(?:go to )?(?:the )?(?:previous|last)(?: step| one)?|go backwards?')) return { type: 'back' };
  if (is('(?:repeat|say)(?: that| it| the step)?(?: again)?|read (?:that|it)(?: again)?|(?:come )?again|what was that')) return { type: 'repeat' };
  const step = /^(?:go to |skip to |read )?step (\d+)$/.exec(text);
  if (step) return { type: 'step', step: +step[1] };

  if (is('(?:cancel|stop|clear|turn off|end) (?:the |my )?(?:timer|timers|alarm)')) return { type: 'cancelTimer' };
  if (is('how (?:long|much time|much longer)(?: is| have we got| do i have)?(?: left)?(?: on the timer)?|time left')) return { type: 'timeLeft' };
  if (is('(?:(?:start|set|begin)(?: the| a| my)? )?timer')) return { type: 'startTimer', seconds: null };
  const seconds = spokenSeconds(text);
  if (seconds !== null && /^(?:(?:start|set|begin) .*\btimer\b|timer |.* timer$)/.test(text)) return { type: 'startTimer', seconds };
  const much = /^how (?:much|many) (.+?)(?: (?:do|did|should) (?:i|we) (?:need|use|add|put in)| goes in| is (?:it|there))?$/.exec(text);
  if (much) return { type: 'howMuch', item: much[1].replace(/^(?:of )?the /, '') };
  if (is('(?:read |list |what are )?(?:me )?(?:the )?ingredients|what do i need')) return { type: 'ingredients' };
  if (is('stop listening|turn off(?: voice| the mic| the microphone)?')) return { type: 'quiet' };
  if (is('stop(?: talking| it| there)?|got it|be quiet|quiet|shush|shut up|enough')) return { type: 'stop' };
  if (is('(?:im|we are|were|i am|all) (?:done|finished)|finish(?: cooking)?')) return { type: 'done' };
  return is('help|what can i say') || called ? { type: 'help' } : null;
}

const UNIT_WORDS: Record<string, string> = {
  tsp: 'teaspoon', tbsp: 'tablespoon', oz: 'ounce', lb: 'pound', g: 'gram', kg: 'kilogram', ml: 'milliliter', l: 'liter',
};

/** "1½ lb ground beef" -> "1½ pounds ground beef", so it reads aloud naturally. */
export function sayIngredient({ qty, unit, item }: Ingredient, servings: number, base: number): string {
  if (qty === null) return item;
  const word = UNIT_WORDS[unit.toLowerCase().replace(/s$/, '')];
  const plural = (qty * servings) / base > 1 ? 's' : '';
  return [scaleQty(qty, servings, base), word ? word + plural : unit, item].filter(Boolean).join(' ');
}

const stem = (word: string) => word.replace(/(?:es|s)$/, '');

/** Every ingredient that contains all the words asked for. Butter can appear twice, so say them all. */
export function matchIngredients(asked: string, ingredients: Ingredient[]): Ingredient[] {
  const wanted = asked.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && w !== 'the' && w !== 'and').map(stem);
  if (!wanted.length) return [];
  return ingredients.filter(({ item }) => {
    const words = item.toLowerCase().split(/[^a-z]+/).map(stem);
    return wanted.every((w) => words.includes(w));
  });
}

/** 5400 -> "1:30:00", 65 -> "1:05". */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const [h, m] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60)];
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** 5400 -> "1 hour 30 minutes". Seconds are only said under 5 minutes. */
export function sayTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const rounded = s >= 300 ? Math.round(s / 60) * 60 : s;
  const parts: [number, string][] = [
    [Math.floor(rounded / 3600), 'hour'], [Math.floor((rounded % 3600) / 60), 'minute'], [rounded % 60, 'second']];
  return parts.filter(([n]) => n).map(([n, w]) => `${n} ${w}${n === 1 ? '' : 's'}`).join(' ') || '0 seconds';
}
