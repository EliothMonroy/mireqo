import { Modal } from 'react-native';
import type { DiscoverySession } from '../data/discovery-session';
import { LocationSelector } from '../features/location/LocationSelector';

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
      loading={data.areasLoading}
      error={data.areasError}
      persistenceError={data.persistenceError}
      onRetryPersistence={data.retryPersistence}
      onRetry={data.retryAreas}
      onSelect={(id) => {
        data.selectArea(id);
        // A choice is not kept while the stored area cannot be read: stay on
        // the message and its retry.
        if (data.selectedArea || !data.persistenceError) onChosen();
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
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <AreaSelector data={data} onChosen={onClose} onClose={onClose} />
    </Modal>
  );
}
