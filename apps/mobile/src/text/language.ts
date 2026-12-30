import { getLocales, type Locale } from 'expo-localization';

export type Language = 'en' | 'es';
/** The first of the phone's languages that Mireqo has. */
export const languageOf = (locales: Pick<Locale, 'languageCode'>[]) =>
  locales
    .map(({ languageCode }) => languageCode)
    .find((code): code is Language => code === 'en' || code === 'es') ?? 'en';

// Read once: texts are also kept in constants and stores, so another language
// starts the app again (see bootstrap/useLanguageRestart).
export const language = languageOf(getLocales());
/** For the formats of dates, prices and numbers that a person reads. */
export const locale = { en: 'en-US', es: 'es-MX' }[language];
