import { memo, useMemo, useState, useRef } from 'react';
import { useRouter } from 'expo-router';
import {
  ScrollView,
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
} from '../../domain/saved-event';
import { formatSchedule, formatPrice } from '../../domain/event-format';
import { useTheme } from '../../ui/theme';
import { EventCard } from '../../ui/EventCard';
import { Action } from '../../ui/Action';
import { EventNotice } from '../../ui/EventStates';
import { EventCardPlaceholders } from '../../ui/ListStates';
import { usePullRefresh } from '../../ui/usePullRefresh';
// `visible` is false while another tab is shown.
export function SavedScreen({
  visible = true,
  onExplore,
}: {
  visible?: boolean;
  onExplore: () => void;
}) {
  const theme = useTheme();
  const saved = useSaved();
  const offline = useIsOffline();
  const [past, setPast] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const running = useRef<Promise<void>>(undefined);
  const reminders = useReminders();
  // What a tap on the card could not do is said here, where it was tapped.
  const [answered, setAnswered] = useState(false);
  async function refreshAll() {
    setRefreshing(true);
    const { failures, missing } = await refreshSavedEvents(
      saved.store,
      Object.keys(saved.store.getSnapshot().entries),
    );
    setRefreshError(
      failures
        ? `${failures} saved event${failures === 1 ? '' : 's'} could not be refreshed.${missing ? ' Current details are unavailable for some events.' : ''} Your saved snapshots were kept.`
        : null,
    );
    setRefreshing(false);
    running.current = undefined;
  }
  // Joins a refresh already under way, and ends when it does.
  async function refresh() {
    if (saved.ready) await (running.current ??= refreshAll());
  }
  const pull = usePullRefresh(refresh);
  const entries = useMemo(
    () => Object.values(saved.entries).sort(sortSnapshots),
    [saved.entries],
  );
  const stateOf = temporalStateAt(useEventClock(entries, visible));
  const filtered = entries.filter((s) => {
    const state = stateOf(s);
    return past
      ? state === 'ended' || state === 'date-passed'
      : state === 'upcoming' || state === 'undated';
  });
  const dated = filtered.filter((s) => stateOf(s) !== 'undated');
  if (past) dated.sort(sortPastSnapshots);
  const undated = filtered.filter((s) => stateOf(s) === 'undated');
  // Only a successful read can tell that a person never chose.
  const offerReminders =
    saved.ready &&
    reminders.restored &&
    reminders.choice === null &&
    entries.some(
      (s) => s.event.status === 'scheduled' && stateOf(s) === 'upcoming',
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView
        contentContainerStyle={{
          padding: 24,
          gap: 18,
          maxWidth: 680,
          width: '100%',
          alignSelf: 'center',
        }}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={theme.accent}
          />
        }
      >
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
        {!saved.ready && !saved.error && (
          <EventCardPlaceholders label="Loading saved events" />
        )}
        {saved.error && (
          <EventNotice
            message={saved.error}
            label={saved.ready ? 'Retry saving' : 'Retry loading'}
            onRetry={() => saved.store.retry()}
          />
        )}
        {saved.unreadable.length > 0 && (
          <EventNotice
            message={`${saved.unreadable.length} saved event${saved.unreadable.length === 1 ? '' : 's'} could not be read and cannot be shown. Nothing was deleted from this device.`}
          />
        )}
        {offline && (
          <EventNotice message="You’re offline. Saved events show last-known information stored on this device." />
        )}
        {refreshError && (
          <EventNotice
            message={refreshError}
            label="Retry refresh"
            busy={refreshing}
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
        {answered && reminders.settingsProblem && (
          <EventNotice message={reminders.settingsProblem} />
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
            <Action label="Explore Discover" onPress={onExplore} />
          </>
        )}
        {saved.ready && entries.length > 0 && filtered.length === 0 && (
          <Text style={{ color: theme.text }}>
            No {past ? 'past' : 'upcoming'} saved events.
          </Text>
        )}
        {[
          { title: null, items: dated },
          { title: 'Date to be announced', items: undated },
        ].map((group) => (
          <View key={group.title ?? 'dated'} style={{ gap: 12 }}>
            {group.items.length > 0 && group.title && (
              <Text
                accessibilityRole="header"
                style={{ color: theme.text, fontSize: 22, fontWeight: '600' }}
              >
                {group.title}
              </Text>
            )}
            {group.items.map((snapshot) => (
              <SavedRow
                key={snapshot.event.id}
                snapshot={snapshot}
                note={
                  past
                    ? stateOf(snapshot) === 'ended'
                      ? 'Ended'
                      : 'Date passed'
                    : null
                }
                ready={saved.ready}
                offline={offline}
                store={saved.store}
              />
            ))}
          </View>
        ))}
        {entries.length > 0 && (
          <Action
            secondary
            label="Refresh saved details"
            busy={refreshing}
            onPress={() => void refresh()}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// Drawn again only when its own event changes; its taps use that same snapshot.
const SavedRow = memo(function SavedRow({
  snapshot,
  note,
  ready,
  offline,
  store,
}: {
  snapshot: EventSnapshot;
  note: string | null;
  ready: boolean;
  offline: boolean;
  store: SavedStore;
}) {
  const theme = useTheme();
  const router = useRouter();
  return (
    <View>
      <EventCard
        event={snapshot.event}
        schedule={formatSchedule(snapshot.event.schedule)}
        price={formatPrice(snapshot.event.price)}
        saved
        saveReady={ready}
        offline={offline}
        onSave={() => store.toggle(snapshot)}
        onOpen={() =>
          router.push({
            pathname: '/event',
            params: { id: snapshot.event.id },
          })
        }
      />
      <Text style={{ color: theme.muted, marginBottom: 16 }}>
        {snapshot.area.name} ·{' '}
        {snapshot.details ? 'Last-known details' : 'Summary only'}
        {note ? ` · ${note}` : ''}
      </Text>
    </View>
  );
});
