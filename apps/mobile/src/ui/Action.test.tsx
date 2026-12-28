import { render } from '@testing-library/react-native';
import { Action } from './Action';

// React Native on Android writes `busy` over the name of a view without an
// accessibility label, and never takes it back.
test('a button always carries its visible text as its accessibility label', () => {
  const button = (busy?: boolean) => (
    <Action label="Refresh saved details" busy={busy} onPress={jest.fn()} />
  );
  const view = render(button(false));
  const shown = (text: string) => {
    expect(view.getByText(text)).toBeTruthy();
    expect(view.getByRole('button').props.accessibilityLabel).toBe(text);
  };
  shown('Refresh saved details');
  view.rerender(button(true));
  shown('Refreshing…');
  view.rerender(button(false));
  shown('Refresh saved details');
  view.rerender(button());
  shown('Refresh saved details');
});
