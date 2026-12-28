import { memo, type ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Action } from './Action';
import { screenStyles } from './screen-styles';
import { useTheme } from './theme';
export function Notice({
  message,
  label,
  onPress,
}: {
  message: string;
  label?: string;
  onPress?: () => void;
}) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: theme.accentSoft }]}
    >
      <Text style={[screenStyles.copy, { color: theme.text }]}>{message}</Text>
      {label && onPress && <Action secondary label={label} onPress={onPress} />}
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
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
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
interface ListState {
  message: string | null;
  // The request is no longer accepted and needs a new browsing context.
  restart: boolean;
  stale: boolean;
  hasItems: boolean;
}
// Recovery messages above a paged event list. Out of view they stay as they
// were: changing their height would move the rows being read.
export const EventListNotices = memo(
  function EventListNotices({
    offline,
    stale,
    refreshError,
    message,
    restart,
    hasItems,
    onRefresh,
    onRetry,
  }: ListState & {
    inView: boolean;
    offline: boolean;
    refreshError: string | null;
    onRefresh: () => void;
    onRetry: () => void;
  }) {
    return (
      <>
        {offline && (
          <Notice message="You’re offline. Showing events loaded earlier in this session, when available." />
        )}
        {stale && (
          <Notice message="Updating results. Showing the previous browsing snapshot until fresh results arrive." />
        )}
        {refreshError && (
          <Notice
            message={`${hasItems ? 'Showing previously loaded events. ' : ''}${refreshError}`}
            label="Retry refresh"
            onPress={onRefresh}
          />
        )}
        {/* With nothing to show, the failed refresh is the same news again. */}
        {message && (hasItems || !refreshError) && (
          <Notice
            message={`${hasItems ? 'Showing previously loaded events. ' : ''}${message}`}
            label={restart ? 'Restart list' : 'Try again'}
            onPress={restart ? onRefresh : onRetry}
          />
        )}
      </>
    );
  },
  (_, next) => !next.inView && next.hasItems,
);
// Pagination and refresh actions below a paged event list.
export function EventListFooter({
  loadingMore,
  moreError,
  restart,
  stale,
  hasNextPage,
  hasItems,
  onLoadMore,
  onRefresh,
}: Omit<ListState, 'message'> & {
  loadingMore: boolean;
  moreError: string | null;
  hasNextPage: boolean;
  onLoadMore: () => void;
  onRefresh: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={screenStyles.footer}>
      {loadingMore ? (
        <Loading label="Loading more events" />
      ) : moreError ? (
        <Notice
          message={moreError}
          label={restart ? 'Restart list' : 'Retry loading more'}
          onPress={restart ? onRefresh : onLoadMore}
        />
      ) : hasNextPage ? (
        // Stays while results update, so the end of the list does not move.
        <Action
          label="Load more events"
          disabled={stale}
          onPress={onLoadMore}
        />
      ) : hasItems ? (
        <Text style={[screenStyles.copy, { color: theme.muted }]}>
          You’ve explored this selection.
        </Text>
      ) : null}
      {hasItems && (
        <Action secondary label="Refresh events" onPress={onRefresh} />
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
