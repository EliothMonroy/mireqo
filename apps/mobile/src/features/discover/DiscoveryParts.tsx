import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import type {
  Area,
  EventsResponse,
  DiscoveryDate,
  EventSummary,
} from '@mireqo/contracts';
import { useEventCard } from '../../data/event-card';
import { dates } from '../../domain/discovery-filters';
import { Chip, chipStyles } from '../../ui/Chip';
import { EventResultCard } from '../../ui/EventResultCard';
export function DateChoices({
  value,
  onChange,
}: {
  value: DiscoveryDate;
  onChange: (date: DiscoveryDate) => void;
}) {
  return (
    <View style={[chipStyles.row, styles.chips]}>
      {dates.map((date) => (
        <Chip
          key={date.id}
          label={date.label}
          accessibilityLabel={
            date.id === 'default'
              ? 'Reset date to upcoming'
              : `Date: ${date.label}`
          }
          selected={date.id === value}
          onPress={() => onChange(date.id)}
        />
      ))}
    </View>
  );
}
export function Card({
  event,
  area,
  demo,
  asOf,
}: {
  event: EventSummary;
  area?: Area;
  demo?: EventsResponse['demo'];
  asOf?: string;
}) {
  const router = useRouter();
  const { preview, ...card } = useEventCard(event, area, demo, asOf);
  return (
    <EventResultCard
      {...card}
      event={event}
      onOpen={() => {
        preview();
        router.push({ pathname: '/event', params: { id: event.id } });
      }}
    />
  );
}
const styles = StyleSheet.create({ chips: { paddingVertical: 16 } });
