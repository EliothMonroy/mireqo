import { memo, useMemo, useState, useRef } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, View, Text, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  useSaved,
  useSavedProblem,
  useEventClock,
} from '../../data/saved-context';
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
import { areaName } from '../../domain/names';
import { formatSchedule, formatPrice } from '../../domain/event-format';
import { useTheme } from '../../ui/theme';
import { EventCard } from '../../ui/EventCard';
import { Action } from '../../ui/Action';
import { Chip } from '../../ui/Chip';
import { EventNotice } from '../../ui/EventStates';
import { EventCardPlaceholders } from '../../ui/ListStates';
import { screenStyles } from '../../ui/screen-styles';
import { usePullRefresh } from '../../ui/usePullRefresh';
import { t } from '../../text';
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
  const savedProblem = useSavedProblem();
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
        ? [
            t.saved.notRefreshed(failures),
            missing && t.saved.someMissing,
            t.saved.kept,
          ]
            .filter(Boolean)
            .join(' ')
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
    reminders.restored &&
    reminders.choice === null &&
    entries.some(
      (s) => s.event.status === 'scheduled' && stateOf(s) === 'upcoming',
    );
  return (
    <SafeAreaView
      style={[screenStyles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView
        contentContainerStyle={[
          screenStyles.content,
          { gap: 18, paddingBottom: 24 },
        ]}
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
          maxFontSizeMultiplier={1.6}
          style={{ fontSize: 36, fontWeight: '600', color: theme.text }}
        >
          {t.saved.title}
        </Text>
        <Text style={[screenStyles.copy, { color: theme.muted }]}>
          {t.saved.subtitle}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {[false, true].map((value) => (
            <Chip
              key={String(value)}
              label={value ? t.saved.past : t.saved.upcoming}
              selected={past === value}
              onPress={() => setPast(value)}
            />
          ))}
        </View>
        {!saved.ready && !savedProblem && (
          <EventCardPlaceholders label={t.saved.loading} />
        )}
        {savedProblem && <EventNotice {...savedProblem} />}
        {saved.unreadable.length > 0 && (
          <EventNotice message={t.saved.unreadable(saved.unreadable.length)} />
        )}
        {offline && <EventNotice message={t.saved.offline} />}
        {refreshError && (
          <EventNotice
            message={refreshError}
            label={t.common.retryRefresh}
            busy={refreshing}
            onPress={() => void refresh()}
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
              {t.saved.offerReminders}
            </Text>
            <Action
              label={t.saved.turnOn}
              maxFontSizeMultiplier={2.5}
              onPress={() => {
                setAnswered(true);
                void reminders.turnOn();
              }}
            />
            <Action
              secondary
              label={t.saved.notNow}
              maxFontSizeMultiplier={2.5}
              onPress={() => {
                setAnswered(true);
                reminders.choose('off');
              }}
            />
          </View>
        )}
        {answered && reminders.problem && (
          <EventNotice {...reminders.problem} />
        )}
        {answered &&
          reminders.on &&
          (reminders.permission === 'denied' ||
            reminders.permission === 'askable') && (
            <EventNotice
              message={t.reminders.blocked}
              label={t.common.openPhoneSettings}
              onPress={reminders.openSettings}
            />
          )}
        {answered && reminders.settingsProblem && (
          <EventNotice message={reminders.settingsProblem} />
        )}
        {answered && reminders.on && reminders.failed && (
          <EventNotice
            message={t.reminders.notScheduled}
            label={t.common.tryAgain}
            onPress={reminders.retryScheduling}
          />
        )}
        {saved.ready && entries.length === 0 && (
          <>
            <Text style={{ color: theme.text, fontSize: 18 }}>
              {t.saved.empty}
            </Text>
            <Action label={t.saved.explore} onPress={onExplore} />
          </>
        )}
        {entries.length > 0 && filtered.length === 0 && (
          <Text style={{ color: theme.text }}>
            {past ? t.saved.noPast : t.saved.noUpcoming}
          </Text>
        )}
        {[
          { title: null, items: dated },
          { title: t.event.dateUnknown, items: undated },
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
                      ? t.event.ended
                      : t.event.datePassed
                    : null
                }
                offline={offline}
                store={saved.store}
              />
            ))}
          </View>
        ))}
        {entries.length > 0 && (
          <Action
            secondary
            label={t.saved.refresh}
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
  offline,
  store,
}: {
  snapshot: EventSnapshot;
  note: string | null;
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
        saveReady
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
        {areaName(snapshot.area)} ·{' '}
        {snapshot.details ? t.saved.lastKnown : t.saved.summaryOnly}
        {note ? ` · ${note}` : ''}
      </Text>
    </View>
  );
});
