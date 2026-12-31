import { useMemo, useState } from 'react';
import {
  ScrollView,
  Text,
  View,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { CatalogError } from '../../data/catalog';
import { useEventDetails, detailsError } from '../../data/event-details';
import {
  useSaved,
  useSavedProblem,
  useEventClock,
} from '../../data/saved-context';
import { useIsOffline } from '../../data/discovery-session';
import {
  locationUrl,
  openExternal,
  safeHttps,
  shareEvent,
} from '../../data/event-actions';
import {
  hasCalendarWindow,
  openCalendarWindow,
} from '../../data/device-calendar';
import { calendarEntry } from '../../domain/calendar-entry';
import {
  newestEventSnapshot,
  temporalState,
  type EventSnapshot,
} from '../../domain/saved-event';
import { areaName } from '../../domain/names';
import {
  formatMoment,
  formatPrice,
  formatSchedule,
} from '../../domain/event-format';
import { EventCard } from '../../ui/EventCard';
import { Action } from '../../ui/Action';
import { EventNotice, DetailPlaceholder } from '../../ui/EventStates';
import { Loading } from '../../ui/ListStates';
import { screenStyles } from '../../ui/screen-styles';
import { usePullRefresh } from '../../ui/usePullRefresh';
import { useTheme } from '../../ui/theme';
import { t } from '../../text';
// The largest text of the buttons at the top, which stay side by side while they fit.
const largestAction = 1.6;
const lastKnown = ({ details, refreshedAt, capturedAt }: EventSnapshot) =>
  details && refreshedAt
    ? t.details.lastKnownDetails(formatMoment(refreshedAt))
    : t.details.lastKnownSummary(formatMoment(capturedAt));
export function EventDetailsScreen({
  id,
  onBack,
}: {
  id: string;
  onBack: () => void;
}) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const actionStyle = {
    flex: 1,
    // The padding of a button, and the longest word, "Compartir".
    minWidth: 40 + 78 * Math.min(fontScale, largestAction),
  };
  const saved = useSaved();
  const savedProblem = useSavedProblem();
  const query = useEventDetails(id);
  const client = useQueryClient();
  const offline = useIsOffline();
  const [expanded, setExpanded] = useState(false);
  const [descriptionLines, setDescriptionLines] = useState(Infinity);
  const [actionError, setActionError] = useState<string | null>(null);
  // What is shown stays when its source is gone: the event was removed from
  // Saved, or its preview has expired.
  const [shown, setShown] = useState<EventSnapshot>();
  const snapshot = newestEventSnapshot([
    query.data,
    saved.entries[id],
    client.getQueryData<EventSnapshot>(['event-preview', id]),
    shown,
  ]);
  if (snapshot !== shown) setShown(snapshot);
  const isSaved = !!saved.entries[id];
  const pull = usePullRefresh(() => query.refetch());
  // The details are on their way: they are not missing.
  const loadingDetails = query.isPending && !offline && !snapshot?.details;
  const now = useEventClock(
    useMemo(() => (snapshot ? [snapshot] : []), [snapshot]),
  );
  const perform = (action: () => Promise<unknown>) => {
    setActionError(null);
    void action().catch(() => setActionError(t.details.actionFailed));
  };
  const longDescription = (snapshot?.details?.description?.length ?? 0) > 200;
  // Offered until the text is measured, so that it can always be opened.
  const canExpandDescription = longDescription && descriptionLines > 5;
  const phase = snapshot ? temporalState(snapshot, now) : null;
  const external = safeHttps(snapshot?.details?.externalUrl);
  const location = snapshot ? locationUrl(snapshot) : null;
  const entry =
    snapshot && !loadingDetails && hasCalendarWindow()
      ? calendarEntry(snapshot, now, external)
      : null;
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
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <View style={actionStyle}>
            <Action
              secondary
              label={t.details.back}
              onPress={onBack}
              maxFontSizeMultiplier={largestAction}
            />
          </View>
          {snapshot && (
            <View style={actionStyle}>
              <Action
                secondary
                label={t.details.share}
                onPress={() => perform(() => shareEvent(snapshot))}
                maxFontSizeMultiplier={largestAction}
              />
            </View>
          )}
        </View>
        {actionError && <EventNotice message={actionError} />}
        {query.isPending && !snapshot && <DetailPlaceholder />}
        {query.error && (
          <EventNotice
            message={
              snapshot
                ? detailsError(query.error, isSaved)
                : query.error instanceof CatalogError &&
                    query.error.code === 'NOT_FOUND'
                  ? t.details.gone
                  : t.details.notLoaded
            }
            label={t.common.tryAgain}
            busy={query.isFetching}
            onPress={() => void query.refetch()}
          />
        )}
        {savedProblem && <EventNotice {...savedProblem} />}
        {snapshot && (
          <>
            <EventCard
              event={snapshot.event}
              schedule={formatSchedule(snapshot.event.schedule)}
              price={formatPrice(snapshot.event.price) ?? t.event.priceUnknown}
              saved={isSaved}
              saveReady={saved.ready}
              saveFailed={!saved.ready && saved.error !== null}
              offline={offline}
              onSave={() => saved.store.toggle(snapshot)}
            />
            <Text style={[screenStyles.copy, { color: theme.muted }]}>
              {t.details.demo(areaName(snapshot.area))}
            </Text>
            {loadingDetails ? (
              <Loading label={t.details.loadingFull} />
            ) : offline || !query.data || query.error ? (
              <EventNotice
                message={`${offline ? `${t.details.offline} ` : ''}${lastKnown(snapshot)}`}
              />
            ) : (
              <Text style={{ color: theme.muted }}>
                {t.details.refreshed(formatMoment(snapshot.refreshedAt!))}
              </Text>
            )}
            {snapshot.event.status === 'cancelled' && (
              <EventNotice message={t.details.cancelled} />
            )}
            {snapshot.event.status === 'postponed' && (
              <EventNotice message={t.details.postponed} />
            )}
            {phase === 'ended' || phase === 'date-passed' ? (
              <EventNotice
                message={
                  phase === 'ended' ? t.details.ended : t.details.datePassed
                }
              />
            ) : null}
            {snapshot.details?.endsAt && (
              <Text style={{ color: theme.text, fontSize: 16 }}>
                {t.details.ends(
                  formatMoment(snapshot.details.endsAt, snapshot.area.timezone),
                )}
              </Text>
            )}
            {snapshot.event.schedule.kind === 'exact' &&
              snapshot.details &&
              !snapshot.details.endsAt && (
                <Text style={{ color: theme.muted }}>
                  {t.details.endUnknown}
                </Text>
              )}
            {entry && (
              <View style={{ gap: 8 }}>
                <Action
                  secondary
                  label={t.calendar.add}
                  onPress={() => perform(() => openCalendarWindow(entry))}
                />
                <Text style={{ color: theme.muted }}>
                  {t.calendar.explained}
                </Text>
              </View>
            )}
            {snapshot.details?.address && (
              <View style={{ gap: 8 }}>
                <Text
                  accessibilityRole="header"
                  style={{ color: theme.text, fontSize: 22, fontWeight: '600' }}
                >
                  {t.details.location}
                </Text>
                <Text
                  style={{ color: theme.text, fontSize: 16, lineHeight: 24 }}
                >
                  {snapshot.event.venue}
                  {'\n'}
                  {snapshot.details.address}
                  {'\n'}
                  {areaName(snapshot.area)}
                </Text>
              </View>
            )}
            {location && (
              <Action
                secondary
                label={t.details.viewLocation}
                onPress={() => perform(() => openExternal(location))}
              />
            )}
            {snapshot.details?.description && (
              <View style={{ gap: 12 }}>
                <Text
                  accessibilityRole="header"
                  style={{ color: theme.text, fontSize: 22, fontWeight: '600' }}
                >
                  {t.details.about}
                </Text>
                <Text
                  numberOfLines={
                    canExpandDescription && !expanded ? 5 : undefined
                  }
                  style={{ color: theme.text, fontSize: 16, lineHeight: 25 }}
                >
                  {snapshot.details.description}
                </Text>
                {longDescription && (
                  // Only measured: a shortened text does not tell on every
                  // phone how many lines it has in full.
                  <View
                    pointerEvents="none"
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={{ position: 'absolute', width: '100%', opacity: 0 }}
                  >
                    <Text
                      testID="full-description"
                      onTextLayout={({ nativeEvent }) =>
                        setDescriptionLines(nativeEvent.lines.length)
                      }
                      style={{ fontSize: 16, lineHeight: 25 }}
                    >
                      {snapshot.details.description}
                    </Text>
                  </View>
                )}
                {canExpandDescription && (
                  <Action
                    secondary
                    label={expanded ? t.details.showLess : t.details.showMore}
                    onPress={() => setExpanded((v) => !v)}
                  />
                )}
              </View>
            )}
            {!snapshot.details && !loadingDetails && (
              <EventNotice
                message={t.details.missing}
                onPress={() => void query.refetch()}
                label={t.details.refresh}
                busy={query.isFetching}
              />
            )}

            {external &&
              snapshot.event.status !== 'cancelled' &&
              phase !== 'ended' &&
              phase !== 'date-passed' && (
                <>
                  <Text style={{ color: theme.muted }}>
                    {t.details.demoLink}
                  </Text>
                  <Action
                    label={t.details.openDemoLink}
                    onPress={() => perform(() => openExternal(external))}
                  />
                </>
              )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
