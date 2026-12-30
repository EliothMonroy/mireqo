import { Platform, type AccessibilityProps } from 'react-native';
import { language, t } from '../text';

type Spoken = Required<
  Pick<AccessibilityProps, 'accessibilityRole' | 'accessibilityState'>
>;
/**
 * On an iPhone, React Native itself says these states, and the roles radio and
 * checkbox, but only in English. In Spanish they are given as the value instead.
 * Android has its own Spanish words for them.
 */
export function spoken(props: Spoken): AccessibilityProps {
  if (Platform.OS !== 'ios' || language === 'en') return props;
  const { accessibilityRole: role, accessibilityState } = props;
  const { checked, expanded, busy, ...state } = accessibilityState!;
  const choice = role === 'radio' || role === 'checkbox';
  const text = [
    choice && t.spoken[role](!!checked),
    expanded && t.spoken.expanded,
    busy && t.spoken.busy,
  ]
    .filter(Boolean)
    .join(', ');
  return {
    accessibilityRole: choice ? undefined : role,
    accessibilityState: state,
    accessibilityValue: text ? { text } : undefined,
  };
}
