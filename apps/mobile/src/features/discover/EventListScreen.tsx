import { useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DiscoveryScope } from '../../domain/discovery-filters';
import {
  useDiscoverySession,
  useIsOffline,
} from '../../data/discovery-session';
import { useDiscoveryRefresh } from '../../data/discovery-results';
import { useSearchList } from '../../data/search-results';
import { categoryNames, scopeTitle } from '../../domain/discovery-filters';
import { formatReferenceDate } from '../../domain/event-format';
import { listFilters, listRequest } from '../../domain/list-filters';
import {
  countFilters,
  defaultFilters,
  filtersInEffect,
} from '../../domain/search-filters';
import { Action } from '../../ui/Action';
import { chipStyles } from '../../ui/Chip';
import {
  FilterButton,
  FilterChips,
  FilterModal,
  PassedDateNotice,
  useFilterSheet,
} from '../../ui/FilterControls';
import { useTheme } from '../../ui/theme';
import {
  EventCardPlaceholders,
  EventListFooter,
  EventListNotices,
} from '../../ui/ListStates';
import { screenStyles as styles } from '../../ui/screen-styles';
import { nearListEnd } from '../../ui/nearListEnd';
import { useHeaderInView } from '../../ui/useHeaderInView';
import { usePullRefresh } from '../../ui/usePullRefresh';
import { Card } from './DiscoveryParts';
export function EventListScreen({
  initialScope,
  onBack,
}: {
  initialScope: DiscoveryScope;
  onBack: () => void;
}) {
  const session = useDiscoverySession();
  const [scope, setScope] = useState(initialScope);
  const renewal = useDiscoveryRefresh(scope.areaId);
  const refreshError = renewal.error;
  // Filters belong to this list: they last until it is left.
  const [list] = useState(() => listFilters(initialScope));
  const [chosen, setFilters] = useState(list.initial);
  const sheet = useFilterSheet();
  // The day of this list's context. It changes only together with it, so the
  // list keeps its day while the session is on another area.
  const [day, setDay] = useState(
    session.context?.area.id === initialScope.areaId
      ? session.context.context.localDate
      : undefined,
  );
  const filters = filtersInEffect(chosen, day);
  const result = useSearchList(
    scope.areaId,
    scope.context,
    listRequest(list.fixed, filters),
    true,
    true,
  );
  const previousSessionToken = useRef(session.context?.context.token);
  useEffect(() => {
    const token = session.context?.context.token;
    if (
      token &&
      token !== previousSessionToken.current &&
      session.context?.area.id === initialScope.areaId
    ) {
      setScope((current) => ({ ...current, context: token }));
      setDay(session.context.context.localDate);
    }
    previousSessionToken.current = token;
  }, [session.context, initialScope.areaId]);
  const theme = useTheme();
  const offline = useIsOffline();
  const first = result.first;
  // The browsing date stays known while a changed filter loads.
  const today = day ?? first?.context.localDate;
  const filtered = countFilters(filters) > 0;
  async function refresh() {
    const next = await renewal.refresh();
    if (next) {
      setScope((current) => ({ ...current, context: next.context.token }));
      setDay(next.context.localDate);
    }
  }
  const pull = usePullRefresh(refresh);
  const headerView = useHeaderInView();
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <FlatList
        onScroll={(event) => {
          headerView.onScroll(event);
          if (nearListEnd(event))
            result.loadAhead(event.nativeEvent.contentSize);
        }}
        data={result.items}
        keyExtractor={(event) => event.id}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => (
          <Card event={item} area={first?.area} demo={first?.demo} />
        )}
        refreshControl={
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
        ListHeaderComponentStyle={styles.listHeader}
        ListHeaderComponent={
          <View style={styles.gap} onLayout={headerView.onLayout}>
            <Action secondary label="Back to Discover" onPress={onBack} />
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={1.45}
              style={[styles.title, { color: theme.text }]}
            >
              {scopeTitle(scope, filters.date === 'any')}
            </Text>
            {scope.interests && (
              <Text style={[styles.copy, { color: theme.muted }]}>
                Based on your interests: {categoryNames(scope.interests)}
              </Text>
            )}
            <Text style={[styles.copy, { color: theme.muted }]}>
              {first?.area.name ??
                session.areas.find((area) => area.id === scope.areaId)?.name ??
                'Selected area'}
              {today ? ` · Browsing date ${formatReferenceDate(today)}` : ''}
            </Text>
            <Text style={[styles.copy, { color: theme.muted }]}>
              Demo events. These are not real listings.
              {first
                ? ` Sample catalog: ${formatReferenceDate(first.demo.referenceDate)}.`
                : ''}
            </Text>
            <View style={chipStyles.row}>
              <FilterButton
                filters={filters}
                expanded={sheet.open}
                onPress={sheet.show}
              />
            </View>
            <FilterChips
              filters={filters}
              today={today}
              onChange={setFilters}
            />
            <PassedDateNotice chosen={chosen} inEffect={filters} />
            {first && (
              <Text
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
                style={[styles.heading, { color: theme.text }]}
              >
                {/* The line is there before the count, so nothing moves. */}
                {first.total === null
                  ? 'Events'
                  : `${first.total} ${first.total === 1 ? 'event' : 'events'}`}
              </Text>
            )}
            <EventListNotices
              inView={headerView.inView}
              offline={offline}
              stale={result.stale}
              refreshError={refreshError}
              message={result.isFetchNextPageError ? null : result.message}
              restart={result.restart}
              hasItems={result.items.length > 0}
              onRefresh={() => {
                void refresh();
              }}
              onRetry={() => {
                void result.refetch();
              }}
            />
          </View>
        }
        ListEmptyComponent={
          result.isPending ? (
            <EventCardPlaceholders label="Loading events" />
          ) : !result.error ? (
            <View style={styles.section}>
              <Text style={[styles.copy, { color: theme.muted }]}>
                {filtered
                  ? 'No events match these filters.'
                  : 'No events match this selection. Return to Discover to choose another date, category or area.'}
              </Text>
              {filtered && (
                <Action
                  label="Clear filters"
                  onPress={() => setFilters(defaultFilters)}
                />
              )}
              <Action
                secondary
                label="Choose another selection"
                onPress={onBack}
              />
            </View>
          ) : null
        }
        ListFooterComponent={
          result.partial && result.isFetching ? (
            <EventCardPlaceholders label="Loading events" />
          ) : (
            <EventListFooter
              loadingMore={result.isFetchingNextPage}
              // The header tells a failed first page, unless it is out of view.
              moreError={
                result.isFetchNextPageError ||
                (result.partial && !headerView.inView)
                  ? result.message
                  : null
              }
              restart={result.restart}
              stale={result.stale}
              hasNextPage={result.hasNextPage}
              hasItems={result.items.length > 0}
              onLoadMore={result.loadMore}
              onRefresh={() => {
                void refresh();
              }}
            />
          )
        }
      />
      <FilterModal
        sheet={sheet}
        applied={filters}
        today={today}
        hiddenSection={list.section}
        onApply={setFilters}
      />
    </SafeAreaView>
  );
}
