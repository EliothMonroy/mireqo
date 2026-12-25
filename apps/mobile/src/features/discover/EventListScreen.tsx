import { useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DiscoveryScope } from '../../data/discovery-catalog';
import {
  useDiscoverySession,
  useIsOffline,
} from '../../data/discovery-session';
import { useDiscoveryRefresh } from '../../data/discovery-results';
import { useSearchList } from '../../data/search-results';
import { scopeTitle } from '../../domain/discovery-filters';
import { formatReferenceDate } from '../../domain/event-format';
import { listFilters, listRequest } from '../../domain/list-filters';
import { countFilters, defaultFilters } from '../../domain/search-filters';
import { Action } from '../../ui/Action';
import { chipStyles } from '../../ui/Chip';
import {
  FilterButton,
  FilterChips,
  FilterModal,
  useFilterSheet,
} from '../../ui/FilterControls';
import { useTheme } from '../../ui/theme';
import {
  EventCardPlaceholders,
  EventListFooter,
  EventListNotices,
} from '../../ui/ListStates';
import { screenStyles as styles } from '../../ui/screen-styles';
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
  const refreshing = renewal.refreshing;
  const refreshError = renewal.error;
  // Filters belong to this list: they last until it is left.
  const [list] = useState(() => listFilters(initialScope));
  const [filters, setFilters] = useState(list.initial);
  const sheet = useFilterSheet();
  const result = useSearchList(
    scope.areaId,
    scope.context,
    listRequest(list.fixed, filters),
    true,
  );
  const previousSessionToken = useRef(session.context?.context.token);
  useEffect(() => {
    const token = session.context?.context.token;
    if (
      token &&
      token !== previousSessionToken.current &&
      session.context?.area.id === initialScope.areaId
    )
      setScope((current) => ({ ...current, context: token }));
    previousSessionToken.current = token;
  }, [session.context, initialScope.areaId]);
  const theme = useTheme();
  const offline = useIsOffline();
  const first = result.first;
  // The browsing date stays known while a changed filter loads.
  const today =
    session.context?.area.id === scope.areaId
      ? session.context.context.localDate
      : first?.context.localDate;
  const filtered = countFilters(filters) > 0;
  async function refresh() {
    const next = await renewal.refresh();
    if (next)
      setScope((current) => ({ ...current, context: next.context.token }));
  }
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <FlatList
        data={result.items}
        keyExtractor={(event) => event.id}
        contentContainerStyle={styles.content}
        renderItem={({ item }) => (
          <Card event={item} area={first?.area} demo={first?.demo} />
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing || result.isPlaceholderData}
            onRefresh={() => {
              void refresh();
            }}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
        ListHeaderComponentStyle={styles.listHeader}
        ListHeaderComponent={
          <View style={styles.gap}>
            <Action secondary label="Back to Discover" onPress={onBack} />
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: theme.text }]}
            >
              {scopeTitle(scope, filters.date === 'any')}
            </Text>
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
            {first && (
              <Text
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
                style={[styles.heading, { color: theme.text }]}
              >
                {first.total} {first.total === 1 ? 'event' : 'events'}
              </Text>
            )}
            <EventListNotices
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
          <EventListFooter
            loadingMore={result.isFetchingNextPage}
            moreError={result.isFetchNextPageError ? result.message : null}
            restart={result.restart}
            stale={result.stale}
            hasNextPage={result.hasNextPage}
            hasItems={result.items.length > 0}
            onLoadMore={() => {
              if (!result.isFetching) void result.fetchNextPage();
            }}
            onRefresh={() => {
              void refresh();
            }}
          />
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
