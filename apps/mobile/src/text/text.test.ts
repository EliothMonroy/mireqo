import { en } from './en';
import { es } from './es';
import { languageOf } from './language';

const phone = (...languages: string[]) =>
  languageOf(languages.map((languageCode) => ({ languageCode })));

test('the first of the phone’s languages that Mireqo has is used', () => {
  expect(phone('es')).toBe('es');
  expect(phone('en', 'es')).toBe('en');
  expect(phone('fr', 'es', 'en')).toBe('es');
  expect(phone('fr', 'de')).toBe('en');
  expect(languageOf([{ languageCode: null }])).toBe('en');
});

// Every text with its place; those with values get the same ones.
function texts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'function')
    return [[path, String(value('·', '·', '·'))]];
  if (typeof value === 'string') return [[path, value]];
  return Object.entries(value as object).flatMap(([key, item]) =>
    texts(item, `${path}.${key}`),
  );
}
test('every text has a Spanish one of its own', () => {
  const spanish = new Map(texts(es));
  const english = texts(en);
  // The types already compare the names, but not the length of a list.
  expect(
    [...spanish.keys()].filter((key) => !key.startsWith('.areas')),
  ).toEqual(english.map(([key]) => key));
  // "Demo" is the same word in both.
  expect(english.filter(([key, text]) => spanish.get(key) === text)).toEqual([
    ['.calendar.demoTitle', 'Demo · ·'],
  ]);
});
test('a text keeps the values it is given', () => {
  const values = (source: object) =>
    texts(source)
      .filter(([, text]) => text.includes('·'))
      .map(([key]) => key)
      .filter((key) => !key.startsWith('.areas'));
  expect(values(es)).toEqual(values(en));
});
