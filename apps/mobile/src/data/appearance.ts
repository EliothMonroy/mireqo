import { Appearance } from 'react-native';
import { createPreferenceList } from './preference-list';
import type { PreferenceStorage } from './preference-sqlite';
import { t } from '../text';

export const appearances = [
  { id: 'system', label: t.settings.system },
  { id: 'light', label: t.settings.light },
  { id: 'dark', label: t.settings.dark },
] as const;
export type AppearanceChoice = (typeof appearances)[number]['id'];

// Stored as a list of one, to share the loading and writing of stored lists.
export function parseAppearance([stored]: unknown[]): AppearanceChoice[] {
  const known = appearances.find(({ id }) => id === stored);
  return known ? [known.id] : [];
}

export function createAppearance(storage: PreferenceStorage) {
  const list = createPreferenceList(storage, {
    key: 'appearance',
    parse: parseAppearance,
    saveError: t.problems.appearanceNotSaved,
    restoreError: t.problems.appearanceNotRestored,
  });
  const choice = (): AppearanceChoice =>
    list.getSnapshot().items[0] ?? 'system';
  // Without a call the app follows the phone.
  let applied: AppearanceChoice = 'system';
  // Subscribed first, so a choice is applied before any screen renders for it.
  list.subscribe(() => {
    const next = choice();
    if (next === applied) return;
    applied = next;
    Appearance.setColorScheme(next === 'system' ? 'unspecified' : next);
  });
  return {
    ...list,
    choice,
    choose: (next: AppearanceChoice) => list.change(() => [next]),
  };
}
export type AppearancePreference = ReturnType<typeof createAppearance>;
