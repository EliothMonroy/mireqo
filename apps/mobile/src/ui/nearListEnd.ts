import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

// About one page of cards: enough to hide a slow answer from a quick reader,
// and too little to load a second page before the first one is read.
const SCREENS_AHEAD = 2;

// Whether a list was scrolled to within two screens of its end. A list still at
// its top is not: opening it must not load more than its first page.
// `onEndReached` is not used because it reports a position once. A report that
// comes while loading is not possible would be lost, and the list would stop.
export function nearListEnd({
  nativeEvent: { contentOffset, contentSize, layoutMeasurement },
}: NativeSyntheticEvent<NativeScrollEvent>) {
  const { height } = layoutMeasurement;
  const left = contentSize.height - height - contentOffset.y;
  return contentOffset.y > 0 && left <= SCREENS_AHEAD * height;
}
