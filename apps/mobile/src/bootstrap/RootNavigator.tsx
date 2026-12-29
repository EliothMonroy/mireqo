import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useAreaPreference } from '../data/preferences';
import { useReminderTap } from '../data/reminder-notifications';
import { closeSheets } from '../ui/Sheet';
import { useOpenDiscover } from './open-discover';

// Held for the whole process: the area chosen during onboarding is stored before
// onboarding ends, so a recreated screen must not decide again.
export function createLaunch() {
  let onboarding: boolean | undefined;
  return {
    read: () => onboarding,
    keep: (value: boolean | undefined) => {
      onboarding = value;
    },
  };
}
export type Launch = ReturnType<typeof createLaunch>;
const processLaunch = createLaunch();

const Onboarding = createContext({ pending: false, finish: () => {} });
export const useOnboarding = () => useContext(Onboarding);

export function RootNavigator({ launch = processLaunch }: { launch?: Launch }) {
  const { areaId, hydrating, error } = useAreaPreference();
  const [open, setOpen] = useState(false);
  const [onboarding, setOnboarding] = useState(launch.read);
  // Stays open while a failed read is retried.
  if (!open && !hydrating) setOpen(true);
  // Only a successful read can tell that a person is new.
  if (onboarding === undefined && !hydrating && !error)
    setOnboarding(areaId === null);
  useEffect(() => {
    launch.keep(onboarding);
  }, [launch, onboarding]);
  useEffect(() => {
    if (!open) return;
    // One frame later, when the first screen has been drawn.
    const frame = requestAnimationFrame(() => SplashScreen.hide());
    return () => cancelAnimationFrame(frame);
  }, [open]);
  // No screen is drawn before it is known which one comes first.
  if (!open) return null;
  return (
    <Onboarding.Provider
      value={{
        pending: onboarding === true,
        finish: () => setOnboarding(false),
      }}
    >
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={onboarding === true}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        {/* Event links are not listed, so they also open before onboarding. */}
        <Stack.Protected guard={onboarding !== true}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="interests" />
          <Stack.Screen name="about" />
        </Stack.Protected>
      </Stack>
      {/* After the stack, so that there is a navigator to open events in. */}
      <ReminderTaps />
    </Onboarding.Provider>
  );
}

// A tapped reminder opens its event, with Discover behind it.
function ReminderTaps() {
  const router = useRouter();
  const openDiscover = useOpenDiscover();
  const { pending } = useOnboarding();
  useReminderTap(
    useCallback(
      (id: string) => {
        closeSheets();
        // Onboarding has no Discover yet; its steps stay behind the event.
        if (!pending) openDiscover();
        router.push({ pathname: '/event', params: { id } });
      },
      [router, openDiscover, pending],
    ),
  );
  return null;
}
