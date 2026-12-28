import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import type { DiscoveryContextResponse } from '@mireqo/contracts';
import type { ReactNode } from 'react';
import { useDiscoverySession } from '../data/discovery-session';
import { SavedContext } from '../data/saved-context';
import type { DiscoveryScope } from '../domain/discovery-filters';
import { EventListScreen } from '../features/discover/EventListScreen';
import { areas, discoverySession } from './discovery-fixtures';
import { savedStore, testClient } from './stores';

const readSession = jest.mocked(useDiscoverySession);
/** Puts the session on `value`; the test file mocks useDiscoverySession. */
export const browse = (value: DiscoveryContextResponse | undefined) =>
  readSession.mockReturnValue(discoverySession({ context: value, areas }));

/** The list on See all. The test file mocks the two catalog modules itself. */
export async function setup(
  initial: Partial<DiscoveryScope> = {},
  { client = testClient(), saved = savedStore() } = {},
) {
  await saved.hydrate();
  const onBack = jest.fn();
  // A second reader mounts in the same tree: a separate render() would make the
  // testing library ignore presses on this one.
  let extra: ReactNode = null;
  const tree = () => (
    <QueryClientProvider client={client}>
      {extra}
      <SavedContext.Provider value={saved}>
        <EventListScreen
          initialScope={{
            areaId: 'coacalco',
            context: 'generation',
            date: 'default',
            ...initial,
          }}
          onBack={onBack}
        />
      </SavedContext.Provider>
    </QueryClientProvider>
  );
  // The real session shares its context through this entry of the cache.
  const share = () => {
    const value = readSession().context;
    if (value) client.setQueryData(['discovery-context', value.area.id], value);
  };
  share();
  const view = render(tree());
  const button = (name: string | RegExp) => view.getByRole('button', { name });
  const press = (name: string) => fireEvent.press(button(name));
  const open = () => fireEvent.press(button(/^Filters( \(\d+\))?$/));
  const shows = (content: string | RegExp) => !!view.queryByText(content);
  return {
    view,
    onBack,
    press,
    open,
    shows,
    has: (name: string) => !!view.queryByRole('button', { name }),
    state: (name: string) => button(name).props.accessibilityState,
    apply(...choices: string[]) {
      open();
      choices.forEach(press);
      press('Apply filters');
    },
    appears: (content: string | RegExp) =>
      waitFor(() => expect(shows(content)).toBe(true)),
    chips: () =>
      view
        .queryAllByRole('button', { name: /^Remove filter: / })
        .map((node) => node.props.accessibilityLabel as string),
    // Every event row on screen, identified by the request that produced it.
    rows: () =>
      view
        .queryAllByRole('button', { name: /^Open / })
        .map((node) => String(node.props.accessibilityLabel).slice(5)),
    rerender() {
      act(share);
      view.rerender(tree());
    },
    add(node: ReactNode) {
      extra = node;
      view.rerender(tree());
    },
  };
}
