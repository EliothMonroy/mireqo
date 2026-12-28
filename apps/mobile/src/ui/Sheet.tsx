import { useEffect, type ReactNode } from 'react';
import { Modal } from 'react-native';

const open = new Set<() => void>();
/** For a screen opened from outside: iOS would keep a sheet on top of it. */
export const closeSheets = () => open.forEach((close) => close());

export function Sheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!visible) return;
    open.add(onClose);
    return () => {
      open.delete(onClose);
    };
  }, [visible, onClose]);
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {children}
    </Modal>
  );
}
