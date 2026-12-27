import {
  parseEventDetailsResponse,
  type EventDetailsResponse,
  type EventSummary,
  type Area,
  type EventsResponse,
  parseEventsResponse,
} from '@mireqo/contracts';
import { reuse } from './formatters';
export type EventSnapshot = {
  event: EventSummary;
  area: Area;
  demo: EventsResponse['demo'];
  details: EventDetailsResponse['details'] | null;
  capturedAt: string;
  refreshedAt: string | null;
};
export function summarySnapshot(
  event: EventSummary,
  area: Area,
  demo: EventsResponse['demo'],
  now = new Date().toISOString(),
): EventSnapshot {
  return {
    event,
    area,
    demo,
    details: null,
    capturedAt: now,
    refreshedAt: null,
  };
}
export function detailSnapshot(
  value: EventDetailsResponse,
  now = new Date().toISOString(),
): EventSnapshot {
  return { ...value, capturedAt: now, refreshedAt: now };
}
/** Choose whole same-event snapshots without assigning freshness to missing details. */
export function newestEventSnapshot(
  id: string,
  ...candidates: (EventSnapshot | undefined)[]
): EventSnapshot | undefined {
  let selected: EventSnapshot | undefined;
  for (const candidate of candidates) {
    if (!candidate || candidate.event.id !== id) continue;
    if (!selected) {
      selected = candidate;
      continue;
    }
    const complete = candidate.details !== null;
    const selectedComplete = selected.details !== null;
    if (complete !== selectedComplete) {
      if (complete) selected = candidate;
      continue;
    }
    const candidateTime = Date.parse(
      complete ? candidate.refreshedAt! : candidate.capturedAt,
    );
    const selectedTime = Date.parse(
      selectedComplete ? selected.refreshedAt! : selected.capturedAt,
    );
    if (candidateTime > selectedTime) selected = candidate;
  }
  return selected;
}

export function parseSnapshot(raw: string): EventSnapshot {
  const value = JSON.parse(raw) as EventSnapshot;
  if (!validEventId(value?.event?.id))
    throw new Error('Invalid snapshot identity');
  parseEventsResponse({
    area: value.area,
    demo: value.demo,
    items: [value.event],
    nextCursor: null,
  });
  if (
    !Number.isFinite(Date.parse(value.capturedAt)) ||
    (value.refreshedAt !== null &&
      !Number.isFinite(Date.parse(value.refreshedAt)))
  )
    throw new Error('Invalid snapshot date');
  if (value.details !== null) {
    parseEventDetailsResponse({
      event: value.event,
      area: value.area,
      demo: value.demo,
      details: value.details,
    });
    if (!value.refreshedAt) throw new Error('Missing detail freshness');
  } else if (value.refreshedAt !== null)
    throw new Error('Invalid summary freshness');
  return value;
}
const dayFormat = reuse(
  (timeZone) =>
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }),
);
export function localDay(instant: number, timezone: string): string {
  const parts = dayFormat(timezone).formatToParts(instant);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

type Scheduled = Pick<EventSnapshot, 'event' | 'details'>;
// Snapshots are replaced, never changed, so what follows from one is kept with it.
function once<S extends Scheduled>(derive: (snapshot: S) => string) {
  const known = new WeakMap<S, string>();
  return (snapshot: S) => {
    let value = known.get(snapshot);
    if (value === undefined) known.set(snapshot, (value = derive(snapshot)));
    return value;
  };
}
// The event's calendar day in its own time zone; empty when unannounced.
const eventDay = once<Scheduled>(({ event: { schedule } }) =>
  schedule.kind === 'unannounced'
    ? ''
    : schedule.kind === 'date-only'
      ? schedule.date
      : localDay(Date.parse(schedule.startsAt), schedule.timezone),
);

export type TemporalState = 'upcoming' | 'ended' | 'date-passed' | 'undated';
/** The state of any number of events at one instant. */
export function temporalStateAt(now: number) {
  const today = reuse((timezone) => localDay(now, timezone));
  return (snapshot: Scheduled): TemporalState => {
    const { schedule } = snapshot.event;
    if (schedule.kind === 'unannounced') return 'undated';
    if (snapshot.details?.endsAt)
      return now >= Date.parse(snapshot.details.endsAt) ? 'ended' : 'upcoming';
    return today(schedule.timezone) > eventDay(snapshot)
      ? 'date-passed'
      : 'upcoming';
  };
}
export const temporalState = (snapshot: Scheduled, now: number) =>
  temporalStateAt(now)(snapshot);

/**
 * Tells of any other instant whether every event is still in the state it has at
 * `now`. Cheap enough for each second: it looks only at the nearest known ends
 * and, for each time zone, the nearest event days on either side.
 */
export function temporalStatesHold(snapshots: Scheduled[], now: number) {
  const stateNow = temporalStateAt(now);
  let ended = -Infinity;
  let ending = Infinity;
  const days = new Map<string, { passed: string; coming: string }>();
  for (const snapshot of snapshots) {
    const { schedule } = snapshot.event;
    if (schedule.kind === 'unannounced') continue;
    const upcoming = stateNow(snapshot) === 'upcoming';
    if (snapshot.details?.endsAt) {
      const end = Date.parse(snapshot.details.endsAt);
      if (!upcoming) ended = Math.max(ended, end);
      else if (end < ending) ending = end;
      continue;
    }
    const day = eventDay(snapshot);
    const near = days.get(schedule.timezone) ?? { passed: '', coming: '~' };
    if (upcoming ? day < near.coming : day > near.passed)
      near[upcoming ? 'coming' : 'passed'] = day;
    days.set(schedule.timezone, near);
  }
  return (instant: number) =>
    instant >= ended &&
    instant < ending &&
    [...days].every(([timezone, { passed, coming }]) => {
      const today = localDay(instant, timezone);
      return today > passed && today <= coming;
    });
}

const clockFormat = reuse(
  (timeZone) =>
    new Intl.DateTimeFormat('sv-SE', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }),
);
const localTime = (instant: string, timezone: string) =>
  clockFormat(timezone).format(new Date(instant)).replace(' ', 'T');

const upcomingKey = once<EventSnapshot>(({ event: { schedule } }) =>
  schedule.kind === 'unannounced'
    ? '9999'
    : schedule.kind === 'date-only'
      ? `${schedule.date}T00:00`
      : localTime(schedule.startsAt, schedule.timezone),
);
export function sortSnapshots(a: EventSnapshot, b: EventSnapshot): number {
  return (
    upcomingKey(a).localeCompare(upcomingKey(b)) ||
    a.event.id.localeCompare(b.event.id)
  );
}
export function validEventId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[a-zA-Z0-9][a-zA-Z0-9_:-]{0,159}$/.test(value)
  );
}

// Unknown ends sort by their calendar day; the suffix is an ordering marker,
// never a fabricated end instant or an assertion of completion.
const pastKey = once<EventSnapshot>((snapshot) =>
  snapshot.details?.endsAt
    ? localTime(snapshot.details.endsAt, snapshot.area.timezone)
    : snapshot.event.schedule.kind === 'unannounced'
      ? '9999'
      : `${eventDay(snapshot)}~`,
);
export function sortPastSnapshots(a: EventSnapshot, b: EventSnapshot): number {
  return (
    pastKey(b).localeCompare(pastKey(a)) || a.event.id.localeCompare(b.event.id)
  );
}
