import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  isValidSearchText,
  type Area,
  type DiscoveryCategory,
  type EventSummary,
} from '@mireqo/contracts';
import type { DiscoverySession } from '../../data/discovery-session';
import { useEventCard, type EventSource } from '../../data/event-card';
import { useRecentSearches } from '../../data/recent-searches-context';
import { useRetainedData } from '../../data/retained-data';
import { useSavedProblem } from '../../data/saved-context';
import { useSearchList } from '../../data/search-results';
import { areaName } from '../../domain/names';
import { formatReferenceDate } from '../../domain/event-format';
import {
  countFilters,
  defaultFilters,
  filtersInEffect,
  searchRequest,
  toggleCategory,
  type SearchFilters,
} from '../../domain/search-filters';
import { Action } from '../../ui/Action';
import { Chip, chipStyles } from '../../ui/Chip';
import { EventResultCard } from '../../ui/EventResultCard';
import {
  FilterButton,
  FilterChips,
  FilterModal,
  PassedDateNotice,
  useFilterSheet,
} from '../../ui/FilterControls';
import {
  BottomNotice,
  EventCardPlaceholders,
  EventListFooter,
  EventListNotices,
  Notice,
} from '../../ui/ListStates';
import { Heading, ScreenTitle } from '../../ui/Headings';
import { screenStyles } from '../../ui/screen-styles';
import { useTheme } from '../../ui/theme';
import { nearListEnd } from '../../ui/nearListEnd';
import { useHeaderInView } from '../../ui/useHeaderInView';
import { usePullRefresh } from '../../ui/usePullRefresh';
import { SearchStart, Suggestions } from './SearchParts';
import { t } from '../../text';

function ResultCard({
  event,
  source,
  onLeave,
}: {
  event: EventSummary;
  source: EventSource;
  onLeave: () => void;
}) {
  const router = useRouter();
  const { preview, ...card } = useEventCard(event, source);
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

// Android wraps a hint that is too long and shows only its first line, off its
// place. An iPhone ends it with dots.
function hintThatFits(room: number, fontScale: number) {
  const { placeholder, field, title } = t.search;
  if (Platform.OS !== 'android') return placeholder;
  // About 10% more than each of these texts needs in both languages, for wider
  // fonts. A shorter text has wider letters on average.
  const fits = (hint: string) => (hint.length * 6.6 + 30) * fontScale <= room;
  return [placeholder, field].find(fits) ?? title;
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
  const list = useRef<FlatList>(null);
  const [text, setText] = useState('');
  const [query, setQuery] = useState<string | null>(null);
  const [chosen, setFilters] = useState<SearchFilters>(defaultFilters);
  const [focused, setFocused] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const sheet = useFilterSheet();
  const recents = useRecentSearches();
  const area = data.selectedArea;
  // The last known day stays while another area loads or fails.
  const today = useRetainedData(data.context?.context.localDate, 'today');
  const filters = filtersInEffect(chosen, today);
  const filterCount = countFilters(filters);
  const active = query !== null || filterCount > 0;
  const result = useSearchList(
    area.id,
    data.context?.context.token,
    searchRequest(query, filters),
    active,
  );
  // Without a query, the cache can still have the rows of an earlier one.
  const items = active ? result.items : [];
  const { first } = result;
  const clearable = text !== '' || query !== null;
  const { width, fontScale } = useWindowDimensions();
  // Without the space around the field and in it, and the button to clear it.
  const hintRoom = width - 84 - (clearable ? 48 : 0);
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

  // Another area starts from the top. The area can change while this tab is
  // hidden, and Android then keeps a position past the end of a shorter list.
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [area.id]);

  function dismiss() {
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
  const pull = usePullRefresh(data.refresh);
  const headerView = useHeaderInView();
  const savedProblem = useSavedProblem();
  function openFilters() {
    dismiss();
    sheet.show();
  }
  // Until there is a context, a failure is that of the first load.
  const renewing = !!data.context || items.length > 0;

  const header = (
    <View style={screenStyles.gap} onLayout={headerView.onLayout}>
      <ScreenTitle title={t.search.title} />
      <View
        style={[
          styles.field,
          { backgroundColor: theme.surface, borderColor: theme.accent },
        ]}
      >
        <TextInput
          ref={input}
          accessibilityLabel={t.search.field}
          placeholder={hintThatFits(hintRoom, fontScale)}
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
        {clearable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.search.clear}
            onPress={() => {
              setText('');
              setQuery(null);
              setInvalid(false);
              input.current?.focus();
            }}
            style={screenStyles.touchTarget}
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
      {invalid && <Notice message={t.search.tooShort} />}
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
          label={`${areaName(area)} ⌄`}
          accessibilityLabel={t.common.changeArea(areaName(area))}
          onPress={() => {
            dismiss();
            onChangeArea();
          }}
        />
        <FilterButton
          filters={filters}
          expanded={sheet.open}
          onPress={openFilters}
        />
      </View>
      <FilterChips filters={filters} today={today} onChange={setFilters} />
      <PassedDateNotice chosen={chosen} inEffect={filters} />
      {data.areaProblem && (
        <Notice {...data.areaProblem} label={t.common.retrySavingArea} />
      )}
      {recents.error && (
        <Notice
          message={recents.error}
          label={t.search.retryRecent}
          onPress={() => recents.store.retry()}
        />
      )}
      {!active ? (
        <>
          {data.isOffline && <Notice message={t.search.offline} />}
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
              {query === null
                ? t.common.events(first.total)
                : t.search.found(t.common.events(first.total), query)}
            </Text>
          )}
          <Text style={[screenStyles.copy, { color: theme.muted }]}>
            {t.common.demoList}
            {first
              ? ` ${t.common.sampleCatalog(formatReferenceDate(first.demo.referenceDate))}`
              : ''}
          </Text>
          <EventListNotices
            inView={headerView.inView}
            list={result}
            offline={data.isOffline}
            refreshError={renewing ? data.contextError : null}
            onRefresh={data.refresh}
          />
          {!renewing && data.contextError && (
            <Notice
              message={data.contextError}
              label={t.common.tryAgain}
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
        ref={list}
        onScroll={(event) => {
          headerView.onScroll(event);
          if (nearListEnd(event))
            result.loadAhead(event.nativeEvent.contentSize);
        }}
        data={items}
        keyExtractor={(event) => event.id}
        contentContainerStyle={screenStyles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        renderItem={({ item }) => (
          // Rows come with their first page.
          <ResultCard event={item} source={first!} onLeave={dismiss} />
        )}
        ListHeaderComponentStyle={screenStyles.listHeader}
        ListHeaderComponent={header}
        // Always present: adding it later would remount the list and the field.
        refreshControl={<RefreshControl {...pull} enabled={active} />}
        ListEmptyComponent={
          !active ? null : first?.total === 0 && !result.isError ? (
            <View style={styles.empty}>
              <Heading title={t.search.noneFound} style={styles.centered} />
              <Text
                style={[
                  screenStyles.copy,
                  styles.centered,
                  { color: theme.muted },
                ]}
              >
                {query === null
                  ? t.common.noFilterMatches
                  : t.search.noMatches(query)}{' '}
                {filterCount ? t.search.changeFilters : t.search.changeQuery}
              </Text>
              {filterCount > 0 && (
                <Action
                  label={t.common.clearFilters}
                  onPress={() => setFilters(defaultFilters)}
                />
              )}
              <Action
                secondary
                label={t.search.again}
                onPress={() => input.current?.focus()}
              />
            </View>
          ) : !first && !result.isError && !data.contextError ? (
            <EventCardPlaceholders label={t.search.searching} />
          ) : null
        }
        ListFooterComponent={
          active ? (
            <EventListFooter list={result} onRefresh={data.refresh} />
          ) : null
        }
      />
      {savedProblem && <BottomNotice {...savedProblem} />}
      <FilterModal
        sheet={sheet}
        applied={filters}
        today={today}
        onApply={setFilters}
      />
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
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
  empty: { paddingVertical: 32, gap: 16 },
  centered: { textAlign: 'center' },
});
