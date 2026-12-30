/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { clock, findTimers, matchIngredients, newWords, parseCommand, parseInterruption, sayIngredient, sayTime } from '../src/cook.ts';

const heard = (text: string) => {
  const c = parseCommand(text);
  return c && Object.values(c).join(' ');
};

test('understands the ways people say things', () => {
  const cases: [string, string][] = [
    ['Next', 'next'], ['next step please', 'next'], ['Okay, next.', 'next'], ['Hey chef, what’s next?', 'next'],
    ['go back', 'back'], ['Back', 'back'], ['back please', 'back'], ['previous', 'back'], ['stop talking', 'stop'], ['Say that again', 'repeat'], ['repeat', 'repeat'], ['Go to step three', 'step 3'],
    ['Start the timer', 'startTimer '], ['Set a timer for ten minutes', 'startTimer 600'],
    ['set a 5 minute timer', 'startTimer 300'], ['set a timer for 1 hour and 30 minutes', 'startTimer 5400'],
    ['set a timer for twenty five minutes', 'startTimer 1500'], ['set a timer for half an hour', 'startTimer 1800'],
    ['timer for an hour and a half', 'startTimer 5400'],
    ['cancel the timer', 'cancelTimer'], ['how long is left', 'timeLeft'], ['How much time left', 'timeLeft'],
    ['How much cream do I need?', 'howMuch cream'], ['how many eggs', 'howMuch eggs'],
    ['how much of the olive oil', 'howMuch olive oil'], ['ingredients', 'ingredients'], ['stop', 'stop'],
    ['stop listening', 'quiet'], ["I'm done", 'done'], ['Chef, can I use yogurt', 'help'],
  ];
  for (const [said, want] of cases) assert.equal(heard(said), want, said);
});

test('can be interrupted, but does not answer itself', () => {
  const step = 'Step 3. Lower the heat to medium. Put the beef back and stop when it is brown.';
  assert.equal(parseInterruption('lower the heat to medium', step), null);
  assert.equal(parseInterruption('put the beef back and stop when', step), null);
  const other = 'Step 4. Pour in the tomatoes, scraping up the browned bits.';
  assert.equal(parseInterruption('stop', other), 'stop');
  assert.equal(parseInterruption('pour in the tomatoes stop', other), 'stop');
  assert.equal(parseInterruption('step four pour in the back', other), 'back');
  assert.equal(parseInterruption('Pour in the go back', other), 'back');
  assert.equal(parseInterruption('scraping up next step', other), 'next');
  assert.equal(parseInterruption('say that again', other), 'repeat');
  assert.equal(parseInterruption('stop listening', other), 'quiet');
  assert.equal(parseInterruption('stop', 'Timer’s done for step 2. Go check on it.'), 'stop');
  assert.equal(parseInterruption('my mom is coming over for dinner next', other), null);
});

test('starter recipes: hearing a whole step read aloud triggers nothing', () => {
  const sql = readFileSync(new URL('../../recipes/starter.sql', import.meta.url), 'utf8');
  for (const m of sql.matchAll(/'(\["[\s\S]*?"\])'::jsonb/g)) {
    for (const step of JSON.parse(m[1].replace(/''/g, "'")) as string[]) {
      const words = step.split(' ');
      words.forEach((_, i) => assert.equal(parseInterruption(words.slice(0, i + 1).join(' '), step), null));
    }
  }
});

test('separates new words from ones already handled', () => {
  assert.equal(newWords('Bake the cookies', 'Bake the cookies next'), 'next');
  assert.equal(newWords('Bake the cookies', 'how much butter'), 'how much butter');
  assert.equal(newWords('', 'go back'), 'go back');
});

test('ignores kitchen chatter', () => {
  for (const said of [
    '', 'the next door neighbor called', 'can you pass me the salt', 'I went back to the store', 'what a great timer',
    'so next week we are going to my moms house for dinner', 'he said stop it', 'we need to set the table',
  ]) assert.equal(parseCommand(said), null, said);
});

test('finds timers in steps', () => {
  const secs = (s: string) => findTimers(s).map((t) => t.seconds);
  assert.deepEqual(secs('Bake for 9 to 11 minutes, until brown.'), [540]);
  assert.deepEqual(secs('Simmer for 3 hours, stirring every 20 minutes.'), [10800]);
  assert.deepEqual(secs('Cook for about 45 minutes more. Rest 30 seconds.'), [2700, 30]);
  assert.deepEqual(secs('Roll into a 12 by 18 inch rectangle at 350°F.'), []);
});

test('finds and reads out scaled ingredients', () => {
  const list = [
    { qty: 1.5, unit: 'lb', item: 'ground beef' }, { qty: 2, unit: '', item: 'large eggs' },
    { qty: 0.25, unit: 'cup', item: 'soft butter, for the dough' }, { qty: 0.5, unit: 'cup', item: 'soft butter, for the filling' },
    { qty: null, unit: '', item: 'Salt, to taste' },
  ];
  assert.equal(matchIngredients('butter', list).length, 2);
  assert.equal(matchIngredients('egg', list)[0].item, 'large eggs');
  assert.deepEqual(matchIngredients('eggplant', list), []);
  assert.equal(sayIngredient(list[0], 8, 4), '3 pounds ground beef');
  assert.equal(sayIngredient(list[4], 8, 4), 'Salt, to taste');
});

test('shows and says times', () => {
  assert.deepEqual([clock(65), clock(5400), clock(-3)], ['1:05', '1:30:00', '0:00']);
  assert.deepEqual([sayTime(5400), sayTime(61), sayTime(0)], ['1 hour 30 minutes', '1 minute 1 second', '0 seconds']);
});

test('starter recipes: every step with a cooking time offers a timer', () => {
  const sql = readFileSync(new URL('../../recipes/starter.sql', import.meta.url), 'utf8');
  const steps = [...sql.matchAll(/'(\["[\s\S]*?"\])'::jsonb/g)].flatMap((m) => JSON.parse(m[1].replace(/''/g, "'")) as string[]);
  assert.ok(steps.length > 50);
  for (const s of steps) if (/\b(for|about) \d+ (minutes|hours)/.test(s)) assert.ok(findTimers(s).length, s);
});
