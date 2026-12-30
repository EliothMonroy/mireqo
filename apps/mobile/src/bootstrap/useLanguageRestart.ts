import { reloadAppAsync } from 'expo';
import { useLocales } from 'expo-localization';
import { useEffect } from 'react';
import { language, languageOf } from '../text/language';

/**
 * Starts the app again in the phone's new language. Android changes it while
 * Mireqo runs; iOS ends the app itself.
 */
export function useLanguageRestart() {
  const wanted = languageOf(useLocales());
  useEffect(() => {
    if (wanted !== language) void reloadAppAsync('language');
  }, [wanted]);
}
