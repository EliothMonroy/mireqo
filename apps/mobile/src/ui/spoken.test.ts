import { Platform } from 'react-native';
import { spoken } from './spoken';
jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'es' }],
}));

afterEach(() => jest.restoreAllMocks());
const radio = {
  accessibilityRole: 'radio' as const,
  accessibilityState: { checked: true, disabled: true },
};
test('an iPhone in Spanish gets the words that React Native has only in English', () => {
  expect(spoken(radio)).toEqual({
    accessibilityRole: undefined,
    accessibilityState: { disabled: true },
    accessibilityValue: { text: 'botón de opción, seleccionado' },
  });
  const button = (state: object) =>
    spoken({ accessibilityRole: 'button', accessibilityState: state });
  expect(button({ busy: true, expanded: true })).toEqual({
    accessibilityRole: 'button',
    accessibilityState: {},
    accessibilityValue: { text: 'abierto, ocupado' },
  });
  expect(button({ busy: false }).accessibilityValue).toBeUndefined();
});
test('Android has its own Spanish words', () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  expect(spoken(radio)).toBe(radio);
});
