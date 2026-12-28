import { fireEvent, render } from '@testing-library/react-native';
import { Calendar } from './Calendar';

test('drawing the calendar and changing month build no formatter', () => {
  const build = jest.spyOn(Intl, 'DateTimeFormat');
  const view = render(
    <Calendar today="2026-09-18" range={null} onPick={jest.fn()} />,
  );
  expect(
    view.getByRole('button', { name: 'Friday, September 18, 2026' }),
  ).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'Next month' }));
  expect(view.getByText('October 2026')).toBeTruthy();
  expect(build).not.toHaveBeenCalled();
  build.mockRestore();
});
