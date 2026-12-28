import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Appearance } from 'react-native';
import { createAppearance } from '../../data/appearance';
import { AppearanceContext } from '../../data/appearance-context';
import { createInterests } from '../../data/interests';
import { InterestsContext } from '../../data/interests-context';
import { RemindersContext } from '../../data/reminders-context';
import { createReminders } from '../../data/reminders';
import { createSavedStore } from '../../data/saved-store';
import { fakeScheduler, tick } from '../../test/reminders-fixtures';
import { SettingsScreen } from './SettingsScreen';

let apply: jest.SpyInstance;
beforeEach(() => {
  apply = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});
afterEach(() => apply.mockRestore());

async function settings(
  stored: Record<string, string> = {},
  storage: { read?: jest.Mock; write?: jest.Mock } = {},
  phone = fakeScheduler(),
) {
  const preferences = {
    initialize: async () => {},
    read: storage.read ?? (async (key: string) => stored[key] ?? null),
    write: storage.write ?? (async () => {}),
  };
  const appearance = createAppearance(preferences);
  const interests = createInterests(preferences);
  const saved = createSavedStore({
    initialize: async () => {},
    read: async () => [],
    write: async () => {},
  });
  const reminders = createReminders(preferences, saved, phone.scheduler);
  await Promise.all([
    appearance.hydrate(),
    interests.hydrate(),
    saved.hydrate(),
    reminders.hydrate(),
  ]);
  const onChooseArea = jest.fn();
  render(
    <AppearanceContext.Provider value={appearance}>
      <InterestsContext.Provider value={interests}>
        <RemindersContext.Provider value={reminders}>
          <SettingsScreen
            location="Coacalco"
            onChooseArea={onChooseArea}
            onChooseInterests={() => {}}
            onOpenAbout={() => {}}
          />
        </RemindersContext.Provider>
      </InterestsContext.Provider>
    </AppearanceContext.Provider>,
  );
  return { appearance, onChooseArea, reminders, ...phone };
}
const checked = () =>
  screen
    .getAllByRole('radio')
    .filter((radio) => radio.props.accessibilityState.checked)
    .map((radio) => radio.props.accessibilityLabel);
const row = (name: string) => screen.queryByRole('button', { name });

test('rows name their values and exactly one appearance is chosen', async () => {
  const { onChooseArea } = await settings();
  expect(row('Interests, None chosen')).toBeTruthy();
  expect(row('About Mireqo')).toBeTruthy();
  fireEvent.press(row('Location, Coacalco')!);
  expect(onChooseArea).toHaveBeenCalled();
  expect(checked()).toEqual(['System default']);
  await act(async () =>
    fireEvent.press(screen.getByRole('radio', { name: 'Dark' })),
  );
  expect(checked()).toEqual(['Dark']);
  expect(screen.getAllByText('✓')).toHaveLength(1);
});
test('stored choices are shown', async () => {
  await settings({ appearance: '["light"]', interests: '["art","music"]' });
  expect(row('Interests, Music, Art')).toBeTruthy();
  expect(checked()).toEqual(['Light']);
});
test('a failed save says so and can be retried', async () => {
  const write = jest.fn().mockRejectedValueOnce(new Error('disk full'));
  const { appearance } = await settings({}, { write });
  await act(async () => {
    fireEvent.press(screen.getByRole('radio', { name: 'Dark' }));
    await appearance.settled();
  });
  expect(checked()).toEqual(['Dark']);
  expect(screen.getByText(/appearance could not be saved/)).toBeTruthy();
  await act(async () => {
    fireEvent.press(row('Retry saving')!);
    await appearance.settled();
  });
  expect(screen.queryByText(/could not be saved/)).toBeNull();
});
test('a failed read offers to load again', async () => {
  let failed = false;
  const read = jest.fn(async (key: string) => {
    if (key === 'appearance' && !failed) {
      failed = true;
      throw new Error('unavailable');
    }
    return key === 'appearance' ? '["dark"]' : null;
  });
  const { appearance } = await settings({}, { read });
  expect(screen.getByText(/appearance could not be restored/)).toBeTruthy();
  await act(async () => {
    fireEvent.press(row('Retry loading')!);
    await appearance.hydrate();
  });
  expect(screen.queryByText(/could not be restored/)).toBeNull();
  expect(checked()).toEqual(['Dark']);
});

const remindersSwitch = () =>
  screen.getByRole('switch', { name: 'Event reminders' });
const settle = (run: () => void) =>
  act(async () => {
    run();
    await tick();
  });

test('reminders are turned on, given another time and turned off', async () => {
  const write = jest.fn(async () => {});
  const { scheduler } = await settings({}, { write });
  expect(screen.getByRole('header', { name: 'Notifications' })).toBeTruthy();
  expect(remindersSwitch()).not.toBeChecked();
  expect(screen.queryByRole('radio', { name: '1 day before' })).toBeNull();
  expect(scheduler.requestPermission).not.toHaveBeenCalled();
  await settle(() => fireEvent.press(remindersSwitch()));
  expect(scheduler.requestPermission).toHaveBeenCalledTimes(1);
  expect(remindersSwitch()).toBeChecked();
  expect(checked()).toEqual(['System default', '1 day before']);
  await settle(() =>
    fireEvent.press(screen.getByRole('radio', { name: 'On the day' })),
  );
  expect(checked()).toEqual(['System default', 'On the day']);
  expect(write).toHaveBeenLastCalledWith('reminders', '["on-day"]');
  await settle(() => fireEvent.press(remindersSwitch()));
  expect(remindersSwitch()).not.toBeChecked();
  expect(write).toHaveBeenLastCalledWith('reminders', '["off"]');
  expect(scheduler.requestPermission).toHaveBeenCalledTimes(1);
});
test('a refusal is explained, with a way to the phone settings', async () => {
  const phone = fakeScheduler('denied');
  phone.phone.answer = 'denied';
  const { reminders } = await settings({}, {}, phone);
  await settle(() => fireEvent.press(remindersSwitch()));
  expect(remindersSwitch()).toBeChecked();
  expect(screen.getByText(/does not allow notifications/)).toBeTruthy();
  fireEvent.press(row('Open phone settings')!);
  expect(phone.scheduler.openSettings).toHaveBeenCalled();
  phone.phone.permission = 'granted';
  await settle(() => reminders.open());
  expect(screen.queryByText(/does not allow notifications/)).toBeNull();
});
test('reminders kept on a phone never asked can be allowed', async () => {
  const phone = fakeScheduler('askable');
  const { reminders } = await settings({ reminders: '["2-hours"]' }, {}, phone);
  await settle(() => reminders.open());
  expect(phone.scheduler.requestPermission).not.toHaveBeenCalled();
  await settle(() => fireEvent.press(row('Allow notifications')!));
  expect(checked()).toEqual(['System default', '2 hours before']);
  expect(screen.queryByText(/does not allow notifications/)).toBeNull();
});
test('a choice that cannot be saved or read says so', async () => {
  const write = jest.fn().mockRejectedValueOnce(new Error('disk full'));
  await settings({}, { write });
  await settle(() => fireEvent.press(remindersSwitch()));
  expect(screen.getByText(/reminder choice could not be saved/)).toBeTruthy();
  await settle(() => fireEvent.press(row('Retry saving')!));
  expect(screen.queryByText(/could not be saved/)).toBeNull();
  screen.unmount();
  const read = jest.fn(async (key: string) => {
    if (key === 'reminders') throw new Error('unavailable');
    return null;
  });
  await settings({}, { read });
  expect(screen.getByText('Could not be loaded')).toBeTruthy();
  // Not only off, for a screen reader.
  expect(
    screen.getByRole('switch', {
      name: 'Event reminders, Could not be loaded',
    }),
  ).toBeTruthy();
  expect(row('Retry loading')).toBeTruthy();
});
test('a failed scheduling says so', async () => {
  const phone = fakeScheduler();
  phone.scheduler.scheduled.mockRejectedValueOnce(new Error('unavailable'));
  await settings({}, {}, phone);
  await settle(() => fireEvent.press(remindersSwitch()));
  // The next run succeeded.
  phone.scheduler.scheduled.mockRejectedValue(new Error('unavailable'));
  await settle(() =>
    fireEvent.press(screen.getByRole('radio', { name: 'On the day' })),
  );
  expect(
    screen.getByText(
      'Reminders could not be scheduled. Mireqo will try again when you next open it.',
    ),
  ).toBeTruthy();
  phone.scheduler.scheduled.mockResolvedValue([]);
  await settle(() => fireEvent.press(row('Try again')!));
  expect(screen.queryByText(/could not be scheduled/)).toBeNull();
});

test('interests that could not be read are not called unchosen', async () => {
  await settings(
    {},
    { read: jest.fn().mockRejectedValue(new Error('unavailable')) },
  );
  expect(row('Interests, Could not be loaded')).toBeTruthy();
  expect(row('Interests, None chosen')).toBeNull();
});
test('phone settings that do not open are reported', async () => {
  const phone = fakeScheduler('denied');
  phone.phone.answer = 'denied';
  phone.scheduler.openSettings.mockRejectedValueOnce(new Error('no activity'));
  await settings({ reminders: '["1-day"]' }, {}, phone);
  await settle(() => fireEvent.press(row('Open phone settings')!));
  expect(screen.getByText(/settings could not be opened/i)).toBeTruthy();
  await settle(() => fireEvent.press(row('Open phone settings')!));
  expect(screen.queryByText(/settings could not be opened/i)).toBeNull();
});
