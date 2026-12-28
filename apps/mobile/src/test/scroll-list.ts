import { act, type RenderAPI } from '@testing-library/react-native';
import { FlatList } from 'react-native';

const SCREEN = 800;

// Scrolls the list on screen to `offset`, or to `left` dp before its end.
export function scrollList(
  view: RenderAPI,
  to: { offset: number } | { left: number },
  content = 4000,
  width = 400,
) {
  const y = 'offset' in to ? to.offset : content - SCREEN - to.left;
  const event = {
    nativeEvent: {
      contentOffset: { x: 0, y },
      contentSize: { width, height: content },
      layoutMeasurement: { width, height: SCREEN },
    },
  };
  // The screen's own handler: a scroll through the native view also starts the
  // list's render timer, which outlives a test.
  act(() => view.UNSAFE_getByType(FlatList).props.onScroll(event));
}
