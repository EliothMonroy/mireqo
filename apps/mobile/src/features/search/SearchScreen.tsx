import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  isValidSearchText,
  type Area,
  type DiscoveryCategory,
  type EventSummary,
  type EventsResponse,
} from '@mireqo/contracts';
import { useDiscoveryRefresh } from '../../data/discovery-results';
import type { DiscoverySession } from '../../data/discovery-session';
import { useEventCard } from '../../data/event-card';
import { useRecentSearches } from '../../data/recent-searches-context';
import { useSearchList } from '../../data/search-results';
import { formatReferenceDate } from '../../domain/event-format';
import {
  countFilters,
  defaultFilters,
  filterChips,
  searchRequest,
  toggleCategory,
  type SearchFilters,
} from '../../domain/search-filters';
import { Action } from '../../ui/Action';
import { Chip, chipStyles } from '../../ui/Chip';
import { EventResultCard } from '../../ui/EventResultCard';
import {
  EventCardPlaceholders,
  EventListFooter,
  EventListNotices,
  Notice,
} from '../../ui/ListStates';
import { screenStyles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';
import { FilterSheet } from './FilterSheet';
import { SearchStart, Suggestions } from './SearchParts';

function ResultCard({
  event,
  area,
  demo,
  onLeave,
}: {
  event: EventSummary;
  area?: Area;
  demo?: EventsResponse['demo'];
  onLeave: () => void;
}) {
  const router = useRouter();
  const { preview, ...card } = useEventCard(event, area, demo);
  return (
    <EventResultCard
      {...card}
      event={event}
      onOpen={() => {
        onLeave();
        preview();
        router.push({ pathname: '/event', params: { id: event.id } });
      }}
    />
  );
}

export function SearchScreen({
  data,
  onChangeArea,
}: {
  data: DiscoverySession & { selectedArea: Area };
  onChangeArea: () => void;
}) {
  const theme = useTheme();
  const input = useRef<TextInput>(null);
  const [text, setText] = useState('');
  const [query, setQuery] = useState<string | null>(null);
  const [filters, setFilters] = useState<SearchFilters>(defaultFilters);
  const [focused, setFocused] = useState(false);
  const [invalid, setInvalid] = useState(false);
  // A new id gives every opening of the sheet a fresh draft.
  const [sheet, setSheet] = useState({ open: false, id: 0 });
  const recents = useRecentSearches();
  const area = data.selectedArea;
  const today = data.context?.context.localDate;
  const filterCount = countFilters(filters);
  const active = query !== null || filterCount > 0;
  const result = useSearchList(
    area.id,
    data.context?.context.token,
    searchRequest(query, filters),
    active,
  );
  const renewal = useDiscoveryRefresh(area.id);
  const items = active ? result.items : [];
  const first = active ? result.first : undefined;
  const suggesting = focused && text !== (query ?? '');

  // Android's Back button hides the keyboard but keeps the field focused, and a
  // focused field cannot be focused again to bring the keyboard back.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const hidden = Keyboard.addListener('keyboardDidHide', () =>
      input.current?.blur(),
    );
    return () => hidden.remove();
  }, []);

  function dismiss() {
    input.current?.blur();
    Keyboard.dismiss();
    setFocused(false);
  }
  function submit(value: string) {
    const next = value.trim();
    setText(next);
    if (next && !isValidSearchText(next)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    dismiss();
    if (!next) {
      setQuery(null);
      return;
    }
    recents.store.add(next);
    if (next === query && result.isError) void result.refetch();
    setQuery(next);
  }
  function addCategory(id: DiscoveryCategory) {
    setText(query ?? '');
    setInvalid(false);
    dismiss();
    if (!filters.category.includes(id)) setFilters(toggleCategory(filters, id));
  }
  function refresh() {
    void renewal.refresh();
  }
  function openFilters() {
    dismiss();
    setSheet(({ id }) => ({ open: true, id: id + 1 }));
  }
  const closeFilters = () => setSheet(({ id }) => ({ open: false, id }));
  const contextError = active ? data.contextError : null;

  const header = (
    <View style={screenStyles.gap}>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={1.6}
        style={[screenStyles.title, { color: theme.text }]}
      >
        Search
      </Text>
      <View
        style={[
          styles.field,
          { backgroundColor: theme.surface, borderColor: theme.accent },
        ]}
      >
        <TextInput
          ref={input}
          accessibilityLabel="Search events"
          placeholder="Search events, artists, venues..."
          placeholderTextColor={theme.muted}
          value={text}
          maxLength={80}
          returnKeyType="search"
          // The keyboard stays open when the text is too short to search.
          submitBehavior="submit"
          autoCorrect={false}
          onChangeText={(value) => {
            setText(value);
            setInvalid(false);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          // The event has the typed text even when a render is still pending.
          onSubmitEditing={(event) => submit(event.nativeEvent.text)}
          style={[styles.input, { color: theme.text }]}
        />
        {(text !== '' || query !== null) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => {
              setText('');
              setQuery(null);
              setInvalid(false);
              input.current?.focus();
            }}
            style={styles.clear}
          >
            <Text
              maxFontSizeMultiplier={1.6}
              style={{ color: theme.muted, fontSize: 22 }}
            >
              ×
            </Text>
          </Pressable>
        )}
      </View>
      {invalid && (
        <Notice message="Enter at least 2 letters or numbers to search." />
      )}
      {suggesting && (
        <Suggestions
          recent={recents.items}
          text={text}
          onRecent={submit}
          onCategory={addCategory}
        />
      )}
      <View style={chipStyles.row}>
        <Chip
          label={`${area.name} ⌄`}
          accessibilityLabel={`Change area, currently ${area.name}`}
          onPress={() => {
            dismiss();
            onChangeArea();
          }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: sheet.open }}
          onPress={openFilters}
          style={[
            styles.filters,
            {
              backgroundColor: filterCount ? theme.accent : theme.accentSoft,
            },
          ]}
        >
          <Text
            style={[
              styles.filtersText,
              { color: filterCount ? theme.background : theme.text },
            ]}
          >
            {filterCount ? `Filters (${filterCount})` : 'Filters'}
          </Text>
        </Pressable>
      </View>
      {filterCount > 0 && (
        <View style={chipStyles.row}>
          {filterChips(filters, today).map((chip) => (
            <Chip
              key={chip.key}
              label={`${chip.label}  ×`}
              accessibilityLabel={`Remove filter: ${chip.label}`}
              onPress={() => setFilters(chip.without)}
            />
          ))}
        </View>
      )}
      {data.persistenceError && (
        <Notice
          message={data.persistenceError}
          label="Retry saving area"
          onPress={data.retryPersistence}
        />
      )}
      {recents.error && (
        <Notice
          message={recents.error}
          label="Retry recent searches"
          onPress={() => recents.store.retry()}
        />
      )}
      {!active ? (
        <>
          {data.isOffline && (
            <Notice message="You’re offline. Searching needs a connection." />
          )}
          <SearchStart
            recent={recents.items}
            onRecent={submit}
            onRemove={(value) => recents.store.remove(value)}
            onClear={() => recents.store.clear()}
            onCategory={addCategory}
          />
        </>
      ) : (
        <>
          {first && (
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={[screenStyles.heading, { color: theme.text }]}
            >
              {first.total} {first.total === 1 ? 'event' : 'events'}
              {query === null ? '' : ` for “${query}”`}
            </Text>
          )}
          <Text style={[screenStyles.copy, { color: theme.muted }]}>
            Demo events. These are not real listings.
            {first
              ? ` Sample catalog: ${formatReferenceDate(first.demo.referenceDate)}.`
              : ''}
          </Text>
          <EventListNotices
            offline={data.isOffline}
            stale={result.stale}
            refreshError={renewal.error ?? (items.length ? contextError : null)}
            message={result.isFetchNextPageError ? null : result.message}
            restart={result.restart}
            hasItems={items.length > 0}
            onRefresh={refresh}
            onRetry={() => {
              void result.refetch();
            }}
          />
          {!items.length && contextError && (
            <Notice
              message={contextError}
              label="Try again"
              onPress={data.refresh}
            />
          )}
        </>
      )}
    </View>
  );

  return (
    <SafeAreaView
      style={[screenStyles.screen, { backgroundColor: theme.background }]}
    >
      <FlatList
        data={items}
        keyExtractor={(event) => event.id}
        contentContainerStyle={screenStyles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item }) => (
          <ResultCard
            event={item}
            area={first?.area}
            demo={first?.demo}
            onLeave={dismiss}
          />
        )}
        ListHeaderComponentStyle={styles.header}
        ListHeaderComponent={header}
        // Always present: adding it later would remount the list and the field.
        refreshControl={
          <RefreshControl
            enabled={active}
            refreshing={renewal.refreshing}
            onRefresh={refresh}
            tintColor={theme.accent}
            colors={[theme.accent]}
          />
        }
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (
            active &&
            result.hasNextPage &&
            !result.isFetching &&
            !result.isError &&
            !result.stale
          )
            void result.fetchNextPage();
        }}
        ListEmptyComponent={
          !active ? null : first?.total === 0 && !result.isError ? (
            <View style={styles.empty}>
              <Text
                accessibilityRole="header"
                style={[
                  screenStyles.heading,
                  styles.centered,
                  { color: theme.text },
                ]}
              >
                No events found
              </Text>
              <Text
                style={[
                  screenStyles.copy,
                  styles.centered,
                  { color: theme.muted },
                ]}
              >
                {query === null
                  ? 'No events match these filters.'
                  : `We couldn’t find events matching “${query}”.`}{' '}
                {filterCount
                  ? 'Try changing your dates or removing some filters.'
                  : 'Try another search term or area.'}
              </Text>
              {filterCount > 0 && (
                <Action
                  label="Clear filters"
                  onPress={() => setFilters(defaultFilters)}
                />
              )}
              <Action
                secondary
                label="Search again"
                onPress={() => input.current?.focus()}
              />
            </View>
          ) : !first && !result.isError && !data.contextError ? (
            <EventCardPlaceholders label="Searching events" />
          ) : null
        }
        ListFooterComponent={
          active ? (
            <EventListFooter
              loadingMore={result.isFetchingNextPage}
              moreError={result.isFetchNextPageError ? result.message : null}
              restart={result.restart}
              stale={result.stale}
              hasNextPage={result.hasNextPage}
              hasItems={items.length > 0}
              onLoadMore={() => {
                if (!result.isFetching) void result.fetchNextPage();
              }}
              onRefresh={refresh}
            />
          ) : null
        }
      />
      <Modal
        visible={sheet.open}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeFilters}
      >
        <FilterSheet
          key={sheet.id}
          applied={filters}
          today={today}
          onClose={closeFilters}
          onApply={(next) => {
            setFilters(next);
            closeFilters();
          }}
        />
      </Modal>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  header: { marginBottom: 16 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderRadius: 16,
  },
  input: {
    flex: 1,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  clear: {
    minWidth: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filters: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filtersText: { fontSize: 14, fontWeight: '700' },
  empty: { paddingVertical: 32, gap: 16 },
  centered: { textAlign: 'center' },
});
