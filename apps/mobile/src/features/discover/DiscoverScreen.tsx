import type { ComponentProps } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Area, DiscoveryCategory } from '@mireqo/contracts';
import type { DiscoverySession } from '../../data/discovery-session';
import type { DiscoveryScope } from '../../data/discovery-catalog';
import {
  categories,
  categoryNames,
  collections,
  scopeTitle,
  type DiscoveryScope as ScreenScope,
} from '../../domain/discovery-filters';
import { areaName } from '../../domain/names';
import { formatReferenceDate } from '../../domain/event-format';
import { Action } from '../../ui/Action';
import { Heading, ScreenTitle } from '../../ui/Headings';
import { useTheme } from '../../ui/theme';
import {
  BottomNotice,
  EventCardPlaceholders,
  Notice,
} from '../../ui/ListStates';
import { screenStyles as styles } from '../../ui/screen-styles';
import { usePullRefresh } from '../../ui/usePullRefresh';
import { DateChoices } from './DiscoveryParts';
import { DiscoverySection, RecommendedSection } from './DiscoverySection';
import { t } from '../../text';
export function DiscoverScreen({
  data,
  interests,
  interestsProblem = null,
  savedProblem = null,
  onChooseInterests,
  onChangeArea,
  onOpen,
}: {
  data: DiscoverySession & { selectedArea: Area };
  interests: DiscoveryCategory[];
  interestsProblem?: ComponentProps<typeof Notice> | null;
  savedProblem?: ComponentProps<typeof Notice> | null;
  onChooseInterests: () => void;
  onChangeArea: () => void;
  onOpen: (scope: ScreenScope) => void;
}) {
  const theme = useTheme();
  const { context, selectedArea } = data;
  const pull = usePullRefresh(data.refresh);
  const scope: DiscoveryScope | null = context
    ? {
        areaId: selectedArea.id,
        context: context.context.token,
        date: data.date,
      }
    : null;
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <ScrollView
        key={`${selectedArea.id}:${data.date}`}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl {...pull} />}
      >
        <Text style={[local.brand, { color: theme.accent }]}>MIREQO</Text>
        <ScreenTitle title={t.discover.title} />
        <Text style={[styles.copy, { color: theme.muted, marginVertical: 8 }]}>
          {t.discover.subtitle}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.common.changeArea(areaName(selectedArea))}
          onPress={onChangeArea}
          style={[local.location, { backgroundColor: theme.accentSoft }]}
        >
          <Text style={[local.locationText, { color: theme.text }]}>
            {areaName(selectedArea)} ⌄
          </Text>
        </Pressable>
        <DateChoices value={data.date} onChange={data.setDate} />
        {data.areaProblem && (
          <Notice {...data.areaProblem} label={t.common.retrySavingArea} />
        )}
        {data.isOffline && <Notice message={t.discover.offline} />}
        {data.contextError && (
          <Notice
            message={[
              context &&
                t.discover.snapshotFrom(
                  context.context.localDate,
                  formatReferenceDate(context.context.localDate),
                ),
              data.contextError,
            ]
              .filter(Boolean)
              .join(' ')}
            label={t.common.tryAgain}
            onPress={data.refresh}
          />
        )}
        <View style={[local.demo, { borderColor: theme.border }]}>
          <Text style={[local.demoTitle, { color: theme.text }]}>
            {t.discover.demoTitle}
          </Text>
          <Text style={[styles.copy, { color: theme.muted }]}>
            {t.discover.demo}
            {context
              ? ` ${t.common.sampleCatalog(formatReferenceDate(context.demo.referenceDate))}`
              : ''}
          </Text>
        </View>
        <Heading title={t.discover.categories} style={{ marginTop: 24 }} />
        <View style={local.categories}>
          {categories.map((category) => (
            <Pressable
              key={category.id}
              accessibilityRole="button"
              accessibilityLabel={t.discover.browse(category.label)}
              disabled={!scope}
              onPress={() =>
                scope && onOpen({ ...scope, category: category.id })
              }
              style={[
                local.category,
                { borderColor: theme.border, backgroundColor: theme.surface },
              ]}
            >
              <Text
                style={{ color: theme.text, fontWeight: '600', fontSize: 15 }}
              >
                {category.label} ↗
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={local.interests}>
          <Action
            secondary
            label={
              interests.length
                ? t.discover.editInterests(categoryNames(interests))
                : t.discover.chooseInterests
            }
            onPress={onChooseInterests}
          />
          {interestsProblem && <Notice {...interestsProblem} />}
        </View>
        {data.contextLoading && (
          <EventCardPlaceholders label={t.discover.preparing} />
        )}
        {scope && (
          <>
            {interests.length > 0 && (
              <RecommendedSection
                scope={scope}
                interests={interests}
                onOpen={onOpen}
                onRestart={data.refresh}
              />
            )}
            <DiscoverySection
              scope={scope}
              title={scopeTitle(scope, data.date === 'default')}
              onOpen={onOpen}
              onRestart={data.refresh}
              emptyRecovery={
                data.date === 'default'
                  ? { label: t.discover.changeArea, onPress: onChangeArea }
                  : {
                      label: t.discover.resetDate,
                      onPress: () => data.setDate('default'),
                    }
              }
            />
            {collections
              .filter(
                (collection) =>
                  data.date === 'default' ||
                  (collection.id !== 'today' && collection.id !== 'weekend'),
              )
              // It would repeat the recommendations.
              .filter(
                (collection) =>
                  collection.id !== 'music' || interests.join() !== 'music',
              )
              .map((collection) => (
                <DiscoverySection
                  key={collection.id}
                  scope={{ ...scope, collection: collection.id }}
                  title={collection.label}
                  onOpen={onOpen}
                  onRestart={data.refresh}
                />
              ))}
          </>
        )}
      </ScrollView>
      {savedProblem && <BottomNotice {...savedProblem} />}
    </SafeAreaView>
  );
}
const local = StyleSheet.create({
  brand: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.5,
    marginBottom: 16,
  },
  location: { minHeight: 48, padding: 14, borderRadius: 16, marginTop: 12 },
  locationText: { fontSize: 18, fontWeight: '600' },
  demo: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 16,
    gap: 6,
  },
  demoTitle: { fontSize: 14, fontWeight: '700' },
  interests: { marginTop: 14 },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  category: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    justifyContent: 'center',
  },
});
