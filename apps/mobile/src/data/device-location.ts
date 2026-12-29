// The only module that talks to the phone's location. It is asked for once, after
// a tap. It must not be stored, logged or sent anywhere: About promises that.
import {
  Accuracy,
  getCurrentPositionAsync,
  requestForegroundPermissionsAsync,
} from 'expo-location';
import { Platform } from 'react-native';
import type { Place } from '../domain/area-finder';

export type DeviceLocation =
  | { status: 'found'; place: Place }
  /** `blocked`: the phone will not ask again, only its settings can allow it. */
  | { status: 'denied' | 'blocked' | 'unavailable' };

const timeLimit = 10_000;

async function currentPlace(): Promise<Place | null> {
  // The package itself can wait forever.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), timeLimit);
  });
  const position = getCurrentPositionAsync({
    // On Android, anything less never uses GPS, and finds nothing on a phone
    // where Google may not use Wi-Fi and cell towers for this.
    accuracy: Platform.OS === 'android' ? Accuracy.High : Accuracy.Balanced,
    // Android's own question about its settings would outlast the time limit.
    mayShowUserSettingsDialog: false,
  });
  try {
    return (await Promise.race([position, late]))?.coords ?? null;
  } finally {
    clearTimeout(timer);
  }
}
export async function locateDevice(): Promise<DeviceLocation> {
  try {
    const { granted, canAskAgain } = await requestForegroundPermissionsAsync();
    if (!granted) return { status: canAskAgain ? 'denied' : 'blocked' };
    const place = await currentPlace();
    return place ? { status: 'found', place } : { status: 'unavailable' };
  } catch {
    // Location is turned off, or the phone could not find it.
    return { status: 'unavailable' };
  }
}
