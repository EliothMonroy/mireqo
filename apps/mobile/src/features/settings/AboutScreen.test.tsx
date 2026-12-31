import { fireEvent, render, screen } from '@testing-library/react-native';
import { AboutScreen } from './AboutScreen';
jest.mock('expo-constants', () => ({
  expoConfig: { version: '9.8.7' },
}));

test('About tells what Mireqo is, what it does with data and its version', () => {
  const done = jest.fn();
  render(<AboutScreen onDone={done} />);
  for (const text of [
    'Mireqo helps you find events in the area you choose.',
    /These are not real event listings/,
    "Mireqo has no accounts. Your area, interests, appearance, recent searches and saved events are kept on this phone, and may be included in your phone's own backups.",
    "To show events, the app sends Mireqo's server the area, dates, filters and words you search for, and which events you open or have saved when it updates them. Interests are sent as a category filter, without anything that says who you are.",
    "Mireqo uses your phone's location only when you tap Use My Location, to find the area you are in. The location is not stored and not sent to Mireqo's server. Directions, event links, sharing and Add to calendar open other apps or websites, which have their own rules. Event pictures can load from other websites too.",
    "If you turn on reminders, they are scheduled on this phone and can show an event's name on your lock screen. While they are on, Mireqo also updates the saved events that start soon when you open it.",
    'Area boundaries: INEGI. Marco Geoestadístico, diciembre de 2025, simplified by Mireqo.',
    'Version 9.8.7',
  ])
    expect(screen.getByText(text)).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Done' }));
  expect(done).toHaveBeenCalled();
});
