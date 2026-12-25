import { useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DiscoveryScope } from '../../data/discovery-catalog';
import {
  useDiscoverySession,
  useIsOffline,
} from '../../data/discovery-session';
import {
  useDiscoveryList,
  useDiscoveryRefresh,
} from '../../data/discovery-results';
import { scopeDateLabel, scopeTitle } from '../../domain/discovery-filters';
import { formatReferenceDate } from '../../domain/event-format';
import { Action } from '../../ui/Action';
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
  const result = useDiscoveryList(scope);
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
  const first = result.data?.pages[0];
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
        ListHeaderComponent={
          <View style={styles.gap}>
            <Action secondary label="Back to Discover" onPress={onBack} />
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: theme.text }]}
            >
              {scopeTitle(scope)}
            </Text>
            <Text style={[styles.copy, { color: theme.muted }]}>
              {first?.area.name ??
                session.areas.find((area) => area.id === scope.areaId)?.name ??
                'Selected area'}{' '}
              · {scopeDateLabel(scope)}
              {first
                ? ` · Browsing date ${formatReferenceDate(first.context.localDate)}`
                : ''}
            </Text>
            <Text style={[styles.copy, { color: theme.muted }]}>
              Demo events. These are not real listings.
              {first
                ? ` Sample catalog: ${formatReferenceDate(first.demo.referenceDate)}.`
                : ''}
            </Text>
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
                No events match this selection. Return to Discover to choose
                another date, category or area.
              </Text>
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
    </SafeAreaView>
  );
}
