/// <reference types="node" />
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { clock, findTimers, matchIngredients, parseCommand, sayIngredient, sayTime } from '../src/cook.ts';

const heard = (text: string) => {
  const c = parseCommand(text);
  return c && Object.values(c).join(' ');
};

test('understands the ways people say things', () => {
  const cases: [string, string][] = [
    ['Next', 'next'], ['next step please', 'next'], ['Okay, next.', 'next'], ['Hey chef, what’s next?', 'next'],
    ['go back', 'back'], ['Say that again', 'repeat'], ['repeat', 'repeat'], ['Go to step three', 'step 3'],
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
