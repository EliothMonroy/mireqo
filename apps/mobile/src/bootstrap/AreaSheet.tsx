import type { DiscoverySession } from '../data/discovery-session';
import { LocationSelector } from '../features/location/LocationSelector';
import { Sheet } from '../ui/Sheet';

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
      <LocationSelector
        data={data}
        open={visible}
        onChosen={onClose}
        onClose={onClose}
      />
    </Sheet>
  );
}
