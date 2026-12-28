import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { nearListEnd } from './nearListEnd';

const at = (offset: number, content: number, height = 800) =>
  nearListEnd({
    nativeEvent: {
      contentOffset: { x: 0, y: offset },
      contentSize: { width: 400, height: content },
      layoutMeasurement: { width: 400, height },
    },
  } as NativeSyntheticEvent<NativeScrollEvent>);

test.each([
  ['opened, before layout', 0, 0, 800, false],
  ['a short list pulled down', -120, 500, 800, false],
  ['a short list pushed up past its end', 40, 500, 800, true],
  ['a jump to the end', 29_200, 30_000, 800, true],
  ['the middle of a long list', 15_000, 30_000, 800, false],
  ['upright, more than two screens left', 1500, 4000, 800, false],
  ['a turned phone, three screens left', 2560, 4000, 360, false],
  ['a turned phone near the end', 2920, 4000, 360, true],
])('%s', (_, offset, content, height, expected) => {
  expect(at(offset, content, height)).toBe(expected);
});
