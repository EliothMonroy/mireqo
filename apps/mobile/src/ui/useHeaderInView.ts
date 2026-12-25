import { useRef, useState } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';

// Whether a list's header is still on screen, at least in part.
export function useHeaderInView() {
  const height = useRef(0);
  const [inView, setInView] = useState(true);
  return {
    inView,
    onLayout: (event: LayoutChangeEvent) => {
      height.current = event.nativeEvent.layout.height;
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) =>
      setInView(event.nativeEvent.contentOffset.y <= height.current),
  };
}
