import { useState, type PropsWithChildren } from 'react';
import { useAppearance } from '../data/appearance-context';
// No screen is drawn before the stored appearance is applied or fails to load.
export function AppearanceGate({ children }: PropsWithChildren) {
  const { hydrating } = useAppearance();
  const [open, setOpen] = useState(!hydrating);
  // Stays open while a failed load is retried.
  if (!open && !hydrating) setOpen(true);
  return open ? children : null;
}
