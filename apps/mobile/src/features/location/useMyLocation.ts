import { useCallback, useEffect, useRef, useState } from 'react';
import type { Area } from '@mireqo/contracts';
import { locateDevice, type DeviceLocation } from '../../data/device-location';
import { findArea } from '../../domain/area-finder';

export type LocationResult =
  | { status: Exclude<DeviceLocation['status'], 'found'> }
  | { status: 'outside'; area: Area; kilometers: number };

/** Looks once for each `find`, and calls `onInside` with the area found there. */
export function useMyLocation(
  areas: Area[],
  open: boolean,
  onInside: (id: string) => void,
) {
  const [finding, setFinding] = useState(false);
  const [result, setResult] = useState<LocationResult | null>(null);
  // The screen can change while the phone looks.
  const latestOnInside = useRef(onInside);
  useEffect(() => {
    latestOnInside.current = onInside;
  });
  // An answer counts only for the latest search, and not after leaving.
  const search = useRef(0);
  const stop = useCallback(() => {
    search.current++;
    setFinding(false);
    setResult(null);
  }, []);
  // On an iPhone a closed sheet stays until it has slid away.
  useEffect(() => stop, [open, stop]);
  async function find() {
    stop();
    const current = search.current;
    setFinding(true);
    const answer = await locateDevice();
    if (current !== search.current) return;
    setFinding(false);
    if (answer.status !== 'found') return setResult(answer);
    const found = findArea(
      answer.place,
      areas.map(({ id }) => id),
    );
    const area = areas.find(({ id }) => id === found?.areaId);
    if (!found || !area) return setResult({ status: 'unavailable' });
    if (found.kilometers === 0) return latestOnInside.current(area.id);
    setResult({ status: 'outside', area, kilometers: found.kilometers });
  }
  return { finding, result, find, stop };
}
