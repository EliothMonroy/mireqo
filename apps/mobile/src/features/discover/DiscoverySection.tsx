import { StyleSheet, Text, View } from 'react-native';
import type { DiscoveryCategory } from '@mireqo/contracts';
import type { DiscoveryScope } from '../../data/discovery-catalog';
import {
  useDiscoveryPreview,
  useRecommendedPreview,
} from '../../data/discovery-results';
import {
  categoryNames,
  type DiscoveryScope as ScreenScope,
} from '../../domain/discovery-filters';
import { Action } from '../../ui/Action';
import { useTheme } from '../../ui/theme';
import { EventCardPlaceholders, Notice } from '../../ui/ListStates';
import { Heading } from '../../ui/Headings';
import { screenStyles as styles } from '../../ui/screen-styles';
import { Card } from './DiscoveryParts';
// The way out of an empty section. A section without one is hidden when empty.
type EmptyRecovery = { label: string; onPress: () => void };
export function DiscoverySection({
  scope,
  title,
  onOpen,
  onRestart,
  emptyRecovery,
}: {
  scope: DiscoveryScope;
  title: string;
  onOpen: (scope: DiscoveryScope) => void;
  onRestart: () => void;
  emptyRecovery?: EmptyRecovery;
}) {
  return (
    <Preview
      result={useDiscoveryPreview(scope)}
      title={title}
      seeAll={
        emptyRecovery ? 'See all events' : `See all ${title.toLowerCase()}`
      }
      onSeeAll={() => onOpen(scope)}
      onRestart={onRestart}
      emptyRecovery={emptyRecovery}
    />
  );
}
export function RecommendedSection({
  scope,
  interests,
  onOpen,
  onRestart,
}: {
  scope: DiscoveryScope;
  interests: DiscoveryCategory[];
  onOpen: (scope: ScreenScope) => void;
  onRestart: () => void;
}) {
  return (
    <Preview
      result={useRecommendedPreview({ ...scope, interests })}
      title="Recommended For You"
      name="recommendations"
      subtitle={`Based on your interests: ${categoryNames(interests)}`}
      seeAll="See all recommendations"
      onSeeAll={() => onOpen({ ...scope, interests })}
      onRestart={onRestart}
    />
  );
}
function Preview({
  result,
  title,
  name = title.toLowerCase(),
  subtitle,
  seeAll,
  onSeeAll,
  onRestart,
  emptyRecovery,
}: {
  result: ReturnType<typeof useDiscoveryPreview | typeof useRecommendedPreview>;
  title: string;
  // Names the section inside its loading and retry labels.
  name?: string;
  subtitle?: string;
  seeAll: string;
  onSeeAll: () => void;
  onRestart: () => void;
  emptyRecovery?: EmptyRecovery;
}) {
  const theme = useTheme();
  const empty =
    result.data?.items.length === 0 && !result.error && !result.isFetching;
  if (empty && !emptyRecovery) return null;
  return (
    <View style={styles.section}>
      <View style={styles.row}>
        <View style={local.titles}>
          <Heading title={title} maxFontSizeMultiplier={2.2} />
          {subtitle && (
            <Text style={[styles.copy, { color: theme.muted }]}>
              {subtitle}
            </Text>
          )}
        </View>
        {result.data?.nextCursor && !result.stale && (
          <Action
            secondary
            maxFontSizeMultiplier={2}
            label={seeAll}
            onPress={onSeeAll}
          />
        )}
      </View>
      {result.isPending && <EventCardPlaceholders label={`Loading ${name}`} />}
      {result.stale && (
        <Notice message="Updating this section. Showing the previous browsing snapshot until fresh results arrive." />
      )}
      {result.message && (
        <Notice
          message={`${result.data?.items.length ? 'Showing previously loaded events. ' : ''}${result.message}`}
          label={result.restart ? 'Refresh discovery' : `Retry ${name}`}
          onPress={
            result.restart
              ? onRestart
              : () => {
                  void result.refetch();
                }
          }
        />
      )}
      {result.data?.items.map((event) => (
        <Card key={event.id} event={event} source={result.data!} />
      ))}
      {empty && emptyRecovery && (
        <View style={styles.gap}>
          <Text style={[styles.copy, { color: theme.muted }]}>
            No events match this area and date. Try another date or area.
          </Text>
          <Action
            secondary
            label={emptyRecovery.label}
            onPress={emptyRecovery.onPress}
          />
        </View>
      )}
    </View>
  );
}
const local = StyleSheet.create({ titles: { gap: 4, maxWidth: '100%' } });
