import type { DiscoverySession } from '../data/discovery-session';
import { LocationSelector } from '../features/location/LocationSelector';
import { Sheet } from '../ui/Sheet';

export function AreaSelector({
  data,
  title,
  onChosen,
  onClose,
}: {
  data: DiscoverySession;
  title?: string;
  onChosen: () => void;
  onClose?: () => void;
}) {
  return (
    <LocationSelector
      title={title}
      areas={data.areas}
      selectedId={data.selectedArea?.id}
      loading={data.areasLoading || data.hydrating}
      error={data.areasError}
      persistenceError={data.persistenceError}
      onRetryPersistence={data.retryPersistence}
      onRetry={data.retryAreas}
      onSelect={(id) => {
        data.selectArea(id);
        // A choice is not kept until the stored area has been read: stay here,
        // with the message and its retry when the reading failed.
        if (data.selectedArea || !(data.hydrating || data.persistenceError))
          onChosen();
      }}
      onClose={onClose}
    />
  );
}
export function AreaSheet({
  data,
  visible,
  onClose,
}: {
  data: DiscoverySession;
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose}>
      <AreaSelector data={data} onChosen={onClose} onClose={onClose} />
    </Sheet>
  );
}
