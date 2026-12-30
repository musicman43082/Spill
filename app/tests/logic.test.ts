/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanUrl, formatQty, lines, parseIngredient, scaleQty, siteName } from '../src/logic.ts';

test('formats kitchen fractions', () => {
  assert.equal(formatQty(0.75), '¾');
  assert.equal(formatQty(1.5), '1½');
  assert.equal(formatQty(12), '12');
  assert.equal(formatQty(0.05), '0.1');
});

test('scales by servings', () => {
  assert.equal(scaleQty(12, 5, 4), '15');
  assert.equal(scaleQty(1, 2, 4), '½');
  assert.equal(scaleQty(null, 2, 4), '');
});

test('reads ingredients the way people type them', () => {
  const cases: [string, number | null, string, string][] = [
    ['12 oz rigatoni', 12, 'oz', 'rigatoni'],
    ['1 1/2 cups flour', 1.5, 'cups', 'flour'],
    ['1½ cups flour', 1.5, 'cups', 'flour'],
    ['½ tsp. salt', 0.5, 'tsp', 'salt'],
    ['0.5 lb of butter', 0.5, 'lb', 'butter'],
    ['200g sugar', 200, 'g', 'sugar'],
    ['2 eggs', 2, '', 'eggs'],
    ['Salt to taste', null, '', 'Salt to taste'],
    ['2-3 carrots', null, '', '2-3 carrots'],
    ['10-12 shrimp', null, '', '10-12 shrimp'],
  ];
  for (const [text, qty, unit, item] of cases) assert.deepEqual(parseIngredient(text), { qty, unit, item }, text);
});

test('splits steps and drops blank lines', () => {
  assert.deepEqual(lines(' Boil. \n\n Eat.\n'), ['Boil.', 'Eat.']);
});

test('accepts only plain web links as sources', () => {
  assert.equal(cleanUrl(' www.example.com/pie '), 'https://www.example.com/pie');
  assert.equal(cleanUrl('http://example.com'), 'https://example.com');
  for (const bad of ['pie', 'javascript:alert(1)', 'https://good.com@evil.com/', 'https://a b.com']) {
    assert.equal(cleanUrl(bad), null, bad);
  }
  assert.equal(siteName('https://www.Example.com/pie?x=1'), 'example.com');
});
