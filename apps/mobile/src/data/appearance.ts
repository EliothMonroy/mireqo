import { Appearance } from 'react-native';
import { createPreferenceList } from './preference-list';
import type { PreferenceStorage } from './preference-sqlite';

export const appearances = [
  { id: 'system', label: 'System default' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
] as const;
export type AppearanceChoice = (typeof appearances)[number]['id'];

// Stored as a list of one, to share the loading and writing of stored lists.
export function parseAppearance(value: string | null): AppearanceChoice[] {
  let stored: unknown;
  try {
    stored = JSON.parse(value ?? '[]');
  } catch {
    return [];
  }
  const known = appearances.find(
    ({ id }) => Array.isArray(stored) && stored[0] === id,
  );
  return known ? [known.id] : [];
}

export function createAppearance(storage: PreferenceStorage) {
  const list = createPreferenceList(storage, {
    key: 'appearance',
    parse: parseAppearance,
    saveError:
      'Your appearance could not be saved for next time. It still applies now.',
    restoreError:
      'Your appearance could not be restored. A new choice applies while the app is open.',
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
