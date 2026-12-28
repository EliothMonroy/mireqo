import { render, fireEvent } from '@testing-library/react-native';
import type { ComponentProps } from 'react';
import { Image } from 'react-native';
import { EventCard } from './EventCard';
import { page } from '../test/discovery-fixtures';
const event = page({ areaId: 'coacalco', context: 'x', date: 'default' }, 'one')
  .items[0]!;
test('save and open controls are independent, selected and blocked until hydration', () => {
  const open = jest.fn();
  const save = jest.fn();
  const view = render(
    <EventCard
      event={event}
      schedule="Date to be announced"
      price={null}
      onOpen={open}
      onSave={save}
      saved
      saveReady
    />,
  );
  fireEvent.press(view.getByRole('button', { name: 'Remove one from Saved' }));
  expect(save).toHaveBeenCalledTimes(1);
  expect(open).not.toHaveBeenCalled();
  expect(
    view.getByRole('button', { name: 'Remove one from Saved' }).props
      .accessibilityState.selected,
  ).toBe(true);
  fireEvent.press(view.getByRole('button', { name: 'Open one' }));
  expect(open).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledTimes(1);
  view.rerender(
    <EventCard
      event={event}
      schedule="Date to be announced"
      price={null}
      onSave={save}
      saved={false}
      saveReady={false}
    />,
  );
  fireEvent.press(view.getByRole('button', { name: 'Save one' }));
  expect(save).toHaveBeenCalledTimes(1);
});
const card = (props: Partial<ComponentProps<typeof EventCard>> = {}) => (
  <EventCard
    event={event}
    schedule="Date to be announced"
    price={null}
    onSave={jest.fn()}
    saved={false}
    saveReady
    {...props}
  />
);
test('without something to open, the card is text with a heading, not a disabled control', () => {
  const view = render(card());
  const heading = view.getByRole('header', { name: 'one' });
  for (let node = heading.parent; node; node = node.parent)
    if (typeof node.type === 'string')
      expect([
        node.props.accessible,
        node.props.accessibilityState?.disabled,
      ]).not.toContain(true);
});
test('an image that failed is tried again for a new address or connection', () => {
  const remote = (url: string) => ({
    ...event,
    image: { kind: 'remote' as const, url, alt: null },
  });
  const shown = () => !!view.UNSAFE_queryByType(Image);
  const fail = () => fireEvent(view.UNSAFE_getByType(Image), 'error');
  const first = remote('https://images.example/a.jpg') as typeof event;
  const second = remote('https://images.example/b.jpg') as typeof event;
  const view = render(card({ event: first, offline: true }));
  fail();
  expect(shown()).toBe(false);
  expect(view.getByText('Event image unavailable')).toBeTruthy();
  view.rerender(card({ event: { ...first }, offline: true }));
  expect(shown()).toBe(false);
  view.rerender(card({ event: first, offline: false }));
  expect(shown()).toBe(true);
  fail();
  view.rerender(card({ event: second, offline: false }));
  expect(shown()).toBe(true);
});
