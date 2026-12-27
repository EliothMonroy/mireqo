import { memo, useMemo, useState, useRef } from 'react';
import { useRouter } from 'expo-router';
import {
  SectionList,
  View,
  Text,
  Pressable,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSaved, useEventClock } from '../../data/saved-context';
import { refreshSavedEvents } from '../../data/saved-refresh';
import type { SavedStore } from '../../data/saved-store';
import { useReminders } from '../../data/reminders-context';
import { useIsOffline } from '../../data/discovery-session';
import {
  sortSnapshots,
  sortPastSnapshots,
  temporalStateAt,
  type EventSnapshot,
  type TemporalState,
} from '../../domain/saved-event';
import { formatSchedule, formatPrice } from '../../domain/event-format';
import { useTheme } from '../../ui/theme';
import { EventCard } from '../../ui/EventCard';
import { Action } from '../../ui/Action';
import { EventNotice, DetailPlaceholder } from '../../ui/EventStates';
// `focused` is false while another tab or screen is shown.
export function SavedScreen({ focused = true }: { focused?: boolean }) {
  const theme = useTheme();
  const saved = useSaved();
  const router = useRouter();
  const offline = useIsOffline();
  const [past, setPast] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const active = useRef(false);
  const reminders = useReminders();
  // What a tap on the card could not do is said here, where it was tapped.
  const [answered, setAnswered] = useState(false);
  async function refresh() {
    if (active.current || !saved.ready) return;
    active.current = true;
    setRefreshing(true);
    setRefreshError(null);
    const { failures, missing } = await refreshSavedEvents(
      saved.store,
      Object.keys(saved.store.getSnapshot().entries),
    );
    if (failures)
      setRefreshError(
        `${failures} saved event${failures === 1 ? '' : 's'} could not be refreshed.${missing ? ' Current details are unavailable for some events.' : ''} Your saved snapshots were kept.`,
      );
    setRefreshing(false);
    active.current = false;
  }
  const entries = useMemo(
    () => Object.values(saved.entries).sort(sortSnapshots),
    [saved.entries],
  );
  const now = useEventClock(entries, focused);
  const { stateOf, dated, undated, anyUpcoming } = useMemo(() => {
    const stateOf = temporalStateAt(now);
    const having = (...states: TemporalState[]) =>
      entries.filter((snapshot) => states.includes(stateOf(snapshot)));
    return {
      stateOf,
      dated: past
        ? having('ended', 'date-passed').sort(sortPastSnapshots)
        : having('upcoming'),
      undated: past ? [] : having('undated'),
      anyUpcoming: having('upcoming').some(
        ({ event }) => event.status === 'scheduled',
      ),
    };
  }, [entries, now, past]);
  // Only a successful read can tell that a person never chose.
  const offerReminders =
    saved.ready &&
    reminders.restored &&
    reminders.choice === null &&
    anyUpcoming;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <SectionList
        sections={[
          // Keys keep a group's cards mounted when the other comes or goes.
          { key: 'dated', title: null, data: dated },
          { key: 'undated', title: 'Date to be announced', data: undated },
        ].filter(({ data }) => data.length > 0)}
        keyExtractor={(snapshot) => snapshot.event.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{
          padding: 24,
          maxWidth: 680,
          width: '100%',
          alignSelf: 'center',
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={theme.accent}
          />
        }
        ListHeaderComponent={
          <View style={{ gap: 18, marginBottom: 18 }}>
            <Text
              accessibilityRole="header"
              style={{ fontSize: 36, fontWeight: '600', color: theme.text }}
            >
              Saved
            </Text>
            <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 21 }}>
              Your personal shortlist, stored on this device.
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {[false, true].map((value) => (
                <Pressable
                  key={String(value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: past === value }}
                  onPress={() => setPast(value)}
                  style={{
                    minHeight: 48,
                    padding: 16,
                    borderRadius: 16,
                    backgroundColor:
                      past === value ? theme.accentSoft : theme.surface,
                  }}
                >
                  <Text style={{ fontSize: 16, color: theme.text }}>
                    {value ? 'Past' : 'Upcoming'}
                  </Text>
                </Pressable>
              ))}
            </View>
            {!saved.ready && !saved.error && <DetailPlaceholder />}
            {saved.error && (
              <EventNotice
                message={saved.error}
                label={saved.ready ? 'Retry saving' : 'Retry loading'}
                onRetry={() => saved.store.retry()}
              />
            )}
            {offline && (
              <EventNotice message="You’re offline. Saved events show last-known information stored on this device." />
            )}
            {refreshError && (
              <EventNotice
                message={refreshError}
                label="Retry refresh"
                onRetry={() => void refresh()}
              />
            )}
            {offerReminders && (
              <View
                style={{
                  padding: 16,
                  gap: 12,
                  borderRadius: 16,
                  backgroundColor: theme.accentSoft,
                }}
              >
                <Text
                  maxFontSizeMultiplier={2.5}
                  style={{ color: theme.text, fontSize: 18, fontWeight: '600' }}
                >
                  Want a reminder before your saved events?
                </Text>
                <Action
                  label="Turn on"
                  maxFontSizeMultiplier={2.5}
                  onPress={() => {
                    setAnswered(true);
                    void reminders.turnOn();
                  }}
                />
                <Action
                  secondary
                  label="Not now"
                  maxFontSizeMultiplier={2.5}
                  onPress={() => {
                    setAnswered(true);
                    reminders.choose('off');
                  }}
                />
              </View>
            )}
            {answered && reminders.problem && (
              <EventNotice
                message={reminders.problem.message}
                label={reminders.problem.label}
                onRetry={reminders.problem.onPress}
              />
            )}
            {answered &&
              reminders.on &&
              (reminders.permission === 'denied' ||
                reminders.permission === 'askable') && (
                <EventNotice
                  message="Your phone does not allow notifications from Mireqo, so no reminder will appear."
                  label="Open phone settings"
                  onRetry={reminders.openSettings}
                />
              )}
            {answered && reminders.on && reminders.failed && (
              <EventNotice
                message="Reminders could not be scheduled. Mireqo will try again when you next open it."
                onRetry={reminders.retryScheduling}
              />
            )}
            {saved.ready && entries.length === 0 && (
              <>
                <Text style={{ color: theme.text, fontSize: 18 }}>
                  Keep something to look forward to. Save events as you explore.
                </Text>
                <Action
                  label="Explore Discover"
                  onPress={() => router.navigate('/')}
                />
              </>
            )}
            {saved.ready &&
              entries.length > 0 &&
              dated.length + undated.length === 0 && (
                <Text style={{ color: theme.text }}>
                  No {past ? 'past' : 'upcoming'} saved events.
                </Text>
              )}
          </View>
        }
        renderSectionHeader={({ section: { title } }) =>
          title ? (
            <Text
              accessibilityRole="header"
              style={{
                color: theme.text,
                fontSize: 22,
                fontWeight: '600',
                marginTop: 18,
                marginBottom: 12,
              }}
            >
              {title}
            </Text>
          ) : null
        }
        renderItem={({ item, index }) => {
          const state = stateOf(item);
          return (
            <SavedRow
              snapshot={item}
              first={index === 0}
              note={
                state === 'ended'
                  ? 'Ended'
                  : state === 'date-passed'
                    ? 'Date passed'
                    : null
              }
              ready={saved.ready}
              store={saved.store}
            />
          );
        }}
        ListFooterComponent={
          // Each group takes a gap, also when it is empty.
          <View style={{ marginTop: 18 * (undated.length ? 1 : 2) }}>
            {entries.length > 0 && (
              <Action
                secondary
                label="Refresh saved details"
                onPress={() => void refresh()}
              />
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}

// Rendered again only for its own event, whose latest snapshot its taps use.
const SavedRow = memo(function SavedRow({
  snapshot,
  first,
  note,
  ready,
  store,
}: {
  snapshot: EventSnapshot;
  first: boolean;
  note: string | null;
  ready: boolean;
  store: SavedStore;
}) {
  const theme = useTheme();
  const router = useRouter();
  const { event, area, details } = snapshot;
  return (
    <View style={{ marginTop: first ? 0 : 12 }}>
      <EventCard
        event={event}
        schedule={formatSchedule(event.schedule)}
        price={formatPrice(event.price)}
        saved
        saveReady={ready}
        onSave={() => store.toggle(snapshot)}
        onOpen={() =>
          router.push({ pathname: '/event', params: { id: event.id } })
        }
      />
      <Text style={{ color: theme.muted, marginBottom: 16 }}>
        {area.name} · {details ? 'Last-known details' : 'Summary only'}
        {note && ` · ${note}`}
      </Text>
    </View>
  );
});
