import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppProviders } from '../bootstrap/AppProviders';
import { RootNavigator } from '../bootstrap/RootNavigator';

// Android fades the launch screen out unless it is told not to.
SplashScreen.setOptions({ duration: 0 });

export default function RootLayout() {
  // Expo Router would hide the launch screen before the stored settings are read.
  // RootNavigator does it instead. Not done while loading this file, because the
  // router's own pages, such as /_sitemap, are drawn without RootNavigator.
  useEffect(() => {
    void SplashScreen.preventAutoHideAsync();
  }, []);
  return (
    <AppProviders>
      <StatusBar style="auto" />
      <RootNavigator />
    </AppProviders>
  );
}
