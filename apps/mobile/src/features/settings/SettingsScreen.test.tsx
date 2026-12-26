import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Appearance } from 'react-native';
import { createAppearance } from '../../data/appearance';
import { AppearanceContext } from '../../data/appearance-context';
import { createInterests } from '../../data/interests';
import { InterestsContext } from '../../data/interests-context';
import { SettingsScreen } from './SettingsScreen';

let apply: jest.SpyInstance;
beforeEach(() => {
  apply = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
});
afterEach(() => apply.mockRestore());

async function settings(
  stored: Record<string, string> = {},
  storage: { read?: jest.Mock; write?: jest.Mock } = {},
) {
  const preferences = {
    initialize: async () => {},
    read: storage.read ?? (async (key: string) => stored[key] ?? null),
    write: storage.write ?? (async () => {}),
  };
  const appearance = createAppearance(preferences);
  const interests = createInterests(preferences);
  await Promise.all([appearance.hydrate(), interests.hydrate()]);
  const onChooseArea = jest.fn();
  render(
    <AppearanceContext.Provider value={appearance}>
      <InterestsContext.Provider value={interests}>
        <SettingsScreen
          location="Coacalco"
          onChooseArea={onChooseArea}
          onChooseInterests={() => {}}
          onOpenAbout={() => {}}
        />
      </InterestsContext.Provider>
    </AppearanceContext.Provider>,
  );
  return { appearance, onChooseArea };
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
