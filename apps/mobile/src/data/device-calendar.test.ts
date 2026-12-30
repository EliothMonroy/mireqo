/**
 * A phone far from Mexico City, on the other side of midnight.
 * @jest-environment ./src/test/tokyo-environment.cjs
 */
import { createEventInCalendarAsync } from 'expo-calendar/legacy';
import { Platform } from 'react-native';
import type { CalendarEntry } from '../domain/calendar-entry';
import { hasCalendarWindow, openCalendarWindow } from './device-calendar';
jest.mock('expo-calendar/legacy', () => ({
  createEventInCalendarAsync: jest.fn(),
}));
const open = jest.mocked(createEventInCalendarAsync);
const closed = { action: 'done', id: null } as Awaited<ReturnType<typeof open>>;
const texts = { title: 'Concert', location: 'Park', notes: 'Note' };
const concert: CalendarEntry = {
  ...texts,
  time: {
    startsAt: '2027-01-10T02:00:00.000Z',
    endsAt: '2027-01-10T04:30:00.000Z',
    timezone: 'America/Mexico_City',
  },
};
const day: CalendarEntry = { ...texts, time: { date: '2027-01-09' } };

const on = (os: 'android' | 'ios', version: string | number = 27) => {
  jest.replaceProperty(Platform, 'OS', os);
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version as never);
};
beforeEach(() => {
  jest.useFakeTimers();
  open.mockReset();
  open.mockResolvedValue(closed);
});
afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test.each(['android', 'ios'] as const)(
  'on %s an exact time keeps its instants and time zone',
  async (os) => {
    on(os);
    await openCalendarWindow(concert);
    expect(open).toHaveBeenCalledWith(
      {
        ...texts,
        allDay: false,
        startDate: new Date('2027-01-10T02:00:00Z'),
        endDate: new Date('2027-01-10T04:30:00Z'),
        timeZone: 'America/Mexico_City',
      },
      // Otherwise Back does not lead from the calendar to Mireqo.
      { startNewActivityTask: false },
    );
  },
);
test('on Android a whole day goes from midnight to midnight in UTC', async () => {
  on('android');
  await openCalendarWindow(day);
  expect(open.mock.calls[0]![0]).toEqual({
    ...texts,
    allDay: true,
    startDate: new Date('2027-01-09T00:00:00Z'),
    endDate: new Date('2027-01-10T00:00:00Z'),
    timeZone: 'UTC',
  });
});
test('on an iPhone a whole day is a day of the phone', async () => {
  on('ios');
  await openCalendarWindow(day);
  const { startDate, endDate, allDay } = open.mock.calls[0]![0]!;
  expect(allDay).toBe(true);
  // Midnight in Tokyo.
  expect(startDate).toEqual(new Date('2027-01-08T15:00:00Z'));
  expect(endDate).toEqual(startDate);
});
test('a quick second tap does not open a second window', async () => {
  on('android');
  // The phone can lose the answer, so the button must not wait for it.
  open.mockReturnValue(new Promise(() => {}));
  void openCalendarWindow(concert);
  jest.advanceTimersByTime(500);
  void openCalendarWindow(concert);
  expect(open).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(500);
  void openCalendarWindow(concert);
  expect(open).toHaveBeenCalledTimes(2);
});
test('a phone that cannot open it can be asked again', async () => {
  on('android');
  open.mockRejectedValueOnce(new Error('No calendar app'));
  await expect(openCalendarWindow(concert)).rejects.toThrow('No calendar app');
  await openCalendarWindow(concert);
  expect(open).toHaveBeenCalledTimes(2);
});
// An iPhone before iOS 17 asks for the permission to read the whole calendar.
test.each([
  ['android', 30, true],
  ['ios', '16.7.2', false],
  ['ios', '17.0', true],
  ['ios', '27.3', true],
] as const)('%s %s has the window: %s', (os, version, expected) => {
  on(os, version);
  expect(hasCalendarWindow()).toBe(expected);
});
