import { useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { DiscoveryScope } from '../../domain/discovery-filters';
import {
  useDiscoverySession,
  useIsOffline,
} from '../../data/discovery-session';
import { useDiscoveryRefresh } from '../../data/discovery-results';
import { useSavedProblem } from '../../data/saved-context';
import { useSearchList } from '../../data/search-results';
import { categoryNames, scopeTitle } from '../../domain/discovery-filters';
import { areaName } from '../../domain/names';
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
  BottomNotice,
  EventCardPlaceholders,
  EventListFooter,
  EventListNotices,
} from '../../ui/ListStates';
import { screenStyles as styles } from '../../ui/screen-styles';
import { nearListEnd } from '../../ui/nearListEnd';
import { useHeaderInView } from '../../ui/useHeaderInView';
import { usePullRefresh } from '../../ui/usePullRefresh';
import { Card } from './DiscoveryParts';
import { t } from '../../text';
export function EventListScreen({
  initialScope: scope,
  onBack,
}: {
  initialScope: DiscoveryScope;
  onBack: () => void;
}) {
  const session = useDiscoverySession();
  const renewal = useDiscoveryRefresh(scope.areaId);
  // Filters belong to this list: they last until it is left.
  const list = listFilters(scope);
  const [chosen, setFilters] = useState(list.initial);
  const sheet = useFilterSheet();
  // The day comes with the context of the list's own area, so it stays while the
  // session is on another area.
  const day = renewal.context?.localDate;
  const filters = filtersInEffect(chosen, day);
  const result = useSearchList(
    scope.areaId,
    renewal.context?.token ?? scope.context,
    listRequest(list.fixed, filters),
    true,
  );
  const theme = useTheme();
  const offline = useIsOffline();
  const first = result.first;
  const area =
    first?.area ?? session.areas.find(({ id }) => id === scope.areaId);
  // The browsing date stays known while a changed filter loads.
  const today = day ?? first?.context.localDate;
  const filtered = countFilters(filters) > 0;
  const pull = usePullRefresh(renewal.refresh);
  const headerView = useHeaderInView();
  const savedProblem = useSavedProblem();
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
          // Rows come with their first page.
          <Card event={item} source={first!} />
        )}
        refreshControl={<RefreshControl {...pull} />}
        ListHeaderComponentStyle={styles.listHeader}
        ListHeaderComponent={
          <View style={styles.gap} onLayout={headerView.onLayout}>
            <Action
              secondary
              label={t.common.backToDiscover}
              onPress={onBack}
            />
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={1.45}
              style={[styles.title, { color: theme.text }]}
            >
              {scopeTitle(scope, filters.date === 'any')}
            </Text>
            {scope.interests && (
              <Text style={[styles.copy, { color: theme.muted }]}>
                {t.common.basedOnInterests(categoryNames(scope.interests))}
              </Text>
            )}
            <Text style={[styles.copy, { color: theme.muted }]}>
              {area ? areaName(area) : t.eventList.selectedArea}
              {today
                ? ` · ${t.eventList.browsingDate(formatReferenceDate(today))}`
                : ''}
            </Text>
            <Text style={[styles.copy, { color: theme.muted }]}>
              {t.common.demoList}
              {first
                ? ` ${t.common.sampleCatalog(formatReferenceDate(first.demo.referenceDate))}`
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
                {t.common.events(first.total)}
              </Text>
            )}
            <EventListNotices
              inView={headerView.inView}
              list={result}
              offline={offline}
              refreshError={renewal.error}
              onRefresh={renewal.refresh}
            />
          </View>
        }
        ListEmptyComponent={
          result.isPending ? (
            <EventCardPlaceholders label={t.eventList.loading} />
          ) : !result.error ? (
            <View style={styles.section}>
              <Text style={[styles.copy, { color: theme.muted }]}>
                {filtered ? t.common.noFilterMatches : t.eventList.empty}
              </Text>
              {filtered && (
                <Action
                  label={t.common.clearFilters}
                  onPress={() => setFilters(defaultFilters)}
                />
              )}
              <Action
                secondary
                label={t.eventList.chooseAnother}
                onPress={onBack}
              />
            </View>
          ) : null
        }
        ListFooterComponent={
          <EventListFooter list={result} onRefresh={renewal.refresh} />
        }
      />
      {savedProblem && <BottomNotice {...savedProblem} />}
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
