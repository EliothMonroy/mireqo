import { View } from 'react-native';
import type { EventSummary } from '@mireqo/contracts';
import { formatPrice, formatSchedule } from '../domain/event-format';
import { EventCard } from './EventCard';
import { Notice } from './ListStates';
// An event card with its saved state and any saving failure.
export function EventResultCard({
  event,
  onOpen,
  saved,
  saveReady,
  onSave,
  error,
  retry,
}: {
  event: EventSummary;
  onOpen: () => void;
  saved: boolean;
  saveReady: boolean;
  onSave?: () => void;
  error: string | null;
  retry: () => void;
}) {
  return (
    <View>
      {error && (
        <Notice
          message={error}
          label={saveReady ? 'Retry saving' : 'Retry loading'}
          onPress={retry}
        />
      )}
      <EventCard
        event={event}
        onOpen={onOpen}
        saved={saved}
        saveReady={saveReady}
        onSave={onSave}
        schedule={formatSchedule(event.schedule)}
        price={formatPrice(event.price)}
      />
    </View>
  );
}
