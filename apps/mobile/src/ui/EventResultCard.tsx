import type { EventSummary } from '@mireqo/contracts';
import { formatPrice, formatSchedule } from '../domain/event-format';
import { EventCard } from './EventCard';
// An event card with its saved state.
export function EventResultCard({
  event,
  onOpen,
  saved,
  saveReady,
  onSave,
  saveFailed,
  offline,
}: {
  event: EventSummary;
  onOpen: () => void;
  saved: boolean;
  saveReady: boolean;
  onSave?: () => void;
  saveFailed: boolean;
  offline: boolean;
}) {
  return (
    <EventCard
      event={event}
      onOpen={onOpen}
      saved={saved}
      saveReady={saveReady}
      saveFailed={saveFailed}
      offline={offline}
      onSave={onSave}
      schedule={formatSchedule(event.schedule)}
      price={formatPrice(event.price)}
    />
  );
}
