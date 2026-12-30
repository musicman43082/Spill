// Pure formatting and parsing. No React Native imports, so it runs under `node --test`.

export type Ingredient = { qty: number | null; unit: string; item: string };

export const OUTCOMES = ['Nailed it', 'Pretty close', 'Kitchen chaos'];

const FRACTIONS: [number, string][] = [
  [0.25, '¼'],
  [0.33, '⅓'],
  [0.5, '½'],
  [0.67, '⅔'],
  [0.75, '¾'],
];

export function formatQty(x: number): string {
  const whole = Math.floor(x + 0.04);
  const rest = x - whole;
  const match = FRACTIONS.find(([v]) => Math.abs(v - rest) < 0.07);
  if (match) return (whole || '') + match[1];
  return rest < 0.07 && whole > 0 ? String(whole) : x.toFixed(1);
}

export const scaleQty = (qty: number | null, servings: number, base: number) =>
  qty === null ? '' : formatQty((qty * servings) / base);

const UNITS = new Set(
  ('cup cups tsp tbsp teaspoon teaspoons tablespoon tablespoons oz ounce ounces lb lbs pound pounds ' +
    'g gram grams kg ml l liter liters clove cloves can cans stick sticks pinch slice slices bunch').split(' '),
);
const GLYPHS: Record<string, string> = { '¼': '1/4', '⅓': '1/3', '½': '1/2', '⅔': '2/3', '¾': '3/4' };

/** "1 1/2 cups flour" -> { qty: 1.5, unit: "cups", item: "flour" }. "Salt to taste" has no quantity. */
export function parseIngredient(line: string): Ingredient {
  const text = line.trim().replace(/[¼⅓½⅔¾]/g, (c) => ` ${GLYPHS[c]}`).trim();
  const m = /^(?:(\d+)\s+)?(\d+)\/(\d+)\s*(.+)$/.exec(text);
  const n = /^(\d*\.?\d+)(?!\s*[-–\d])\s*(.+)$/.exec(text);
  let qty: number;
  let rest: string;
  if (m && +m[3] > 0) [qty, rest] = [+(m[1] ?? 0) + +m[2] / +m[3], m[4]];
  else if (n) [qty, rest] = [+n[1], n[2]];
  else return { qty: null, unit: '', item: line.trim() };
  const [first, ...others] = rest.split(/\s+/);
  const unit = first.replace(/\.$/, '');
  return UNITS.has(unit.toLowerCase()) && others.length
    ? { qty, unit, item: others.join(' ').replace(/^of /, '') }
    : { qty, unit: '', item: rest };
}

/** Tidies a pasted link. Returns null unless it is a plain https web address. Matches the database rule. */
export function cleanUrl(text: string): string | null {
  const url = text.trim().replace(/^http:\/\//i, 'https://').replace(/^(?!https:\/\/)/i, 'https://');
  return url.length <= 300 && /^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}([/?#]\S*)?$/i.test(url) ? url : null;
}

/** "https://www.example.com/pie" -> "example.com", so people can see where a link goes. */
export const siteName = (url: string) => url.replace(/^https:\/\/(www\.)?/i, '').split(/[/?#]/)[0].toLowerCase();

export const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

/** Same value for the same id, so a dish keeps its colour everywhere. */
export const pickIndex = (id: string, size: number) =>
  [...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7) % size;
