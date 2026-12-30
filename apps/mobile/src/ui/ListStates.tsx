import { memo, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { Action } from './Action';
import { screenStyles } from './screen-styles';
import { spoken } from './spoken';
import { useTheme } from './theme';
import { t } from '../text';
export function Notice({
  message,
  label,
  busy,
  onPress,
  style,
}: {
  message: string;
  label?: string;
  busy?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
}) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: theme.accentSoft }, style]}
    >
      <Text style={[screenStyles.copy, { color: theme.text }]}>{message}</Text>
      {label && onPress && (
        <Action secondary label={label} busy={busy} onPress={onPress} />
      )}
    </View>
  );
}
// Below the content of a screen: always in view, and no row moves.
export function BottomNotice(props: ComponentProps<typeof Notice>) {
  return (
    <View style={styles.bottom}>
      <Notice {...props} />
    </View>
  );
}
export function Loading({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View style={styles.loading}>
      <ActivityIndicator accessibilityLabel={label} color={theme.accent} />
      <Text style={{ color: theme.muted }}>{label}</Text>
    </View>
  );
}
// Initial content keeps the same image/title/metadata shape as an event card.
// Decorative blocks are hidden from accessibility; one busy announcement
// describes the section without pretending that placeholder events exist.
export function EventCardPlaceholders({ label }: { label: string }) {
  const theme = useTheme();
  return (
    <View
      accessible
      {...spoken({
        accessibilityRole: 'progressbar',
        accessibilityState: { busy: true },
      })}
      accessibilityLabel={label}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {[0, 1].map((key) => (
          <View
            key={key}
            testID="event-card-placeholder"
            style={[
              styles.placeholder,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <View
              testID="event-image-placeholder"
              style={[
                styles.placeholderImage,
                { backgroundColor: theme.imageFallback },
              ]}
            />
            <View
              testID="event-title-placeholder"
              style={[
                styles.placeholderLine,
                { backgroundColor: theme.border },
              ]}
            />
            <View
              testID="event-metadata-placeholder"
              style={[
                styles.placeholderLine,
                { width: '45%', backgroundColor: theme.border },
              ]}
            />
          </View>
        ))}
      </View>
    </View>
  );
}
/** What the notices and the footer show of a paged list of events. */
interface PagedList {
  items: unknown[];
  message: string | null;
  // The request is no longer accepted and needs a new browsing context.
  restart: boolean;
  stale: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  loadMore: () => void;
  refetch: () => Promise<unknown>;
}
// Recovery messages above a paged event list. Out of view they stay as they
// were: changing their height would move the rows being read.
export const EventListNotices = memo(
  function EventListNotices({
    list,
    offline,
    refreshError,
    onRefresh,
  }: {
    list: PagedList;
    inView: boolean;
    offline: boolean;
    refreshError: string | null;
    onRefresh: () => void;
  }) {
    const kept = list.items.length ? `${t.common.previouslyLoaded} ` : '';
    return (
      <>
        {offline && <Notice message={t.lists.offline} />}
        {list.stale && <Notice message={t.lists.updating} />}
        {refreshError && (
          <Notice
            message={`${kept}${refreshError}`}
            label={t.common.retryRefresh}
            onPress={onRefresh}
          />
        )}
        {/* The footer reports a failed next page. With nothing to show, the
            failed refresh is the same news again. */}
        {list.message &&
          !list.isFetchNextPageError &&
          (kept || !refreshError) && (
            <Notice
              message={`${kept}${list.message}`}
              label={list.restart ? t.lists.restart : t.common.tryAgain}
              onPress={list.restart ? onRefresh : () => void list.refetch()}
            />
          )}
      </>
    );
  },
  (_, next) => !next.inView && next.list.items.length > 0,
);
export function EventListFooter({
  list,
  onRefresh,
}: {
  list: PagedList;
  onRefresh: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={screenStyles.footer}>
      {list.isFetchingNextPage ? (
        <Loading label={t.lists.loadingMore} />
      ) : list.isFetchNextPageError && list.message ? (
        <Notice
          message={list.message}
          label={list.restart ? t.lists.restart : t.lists.retryMore}
          onPress={list.restart ? onRefresh : list.loadMore}
        />
      ) : list.hasNextPage ? (
        // Stays while results update, so the end of the list does not move.
        <Action
          label={t.lists.loadMore}
          disabled={list.stale}
          onPress={list.loadMore}
        />
      ) : list.items.length > 0 ? (
        <Text style={[screenStyles.copy, { color: theme.muted }]}>
          {t.lists.end}
        </Text>
      ) : null}
      {list.items.length > 0 && (
        <Action secondary label={t.lists.refresh} onPress={onRefresh} />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  notice: { borderRadius: 16, padding: 16, gap: 12, marginVertical: 8 },
  bottom: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: 24,
  },
  loading: { padding: 24, gap: 12, alignItems: 'center' },
  placeholder: {
    borderWidth: 1,
    borderRadius: 24,
    overflow: 'hidden',
    marginBottom: 24,
    paddingBottom: 24,
  },
  placeholderImage: { height: 200, marginBottom: 24 },
  placeholderLine: {
    height: 16,
    width: '75%',
    marginHorizontal: 24,
    marginBottom: 16,
    borderRadius: 5,
  },
});
