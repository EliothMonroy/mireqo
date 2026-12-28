import { createReminders } from './reminders';
import { createSavedStore } from './saved-store';
import { planReminders, type ReminderChoice } from '../domain/reminders';
import { summarySnapshot, type EventSnapshot } from '../domain/saved-event';
import { context, page } from '../test/discovery-fixtures';
import { fakeScheduler, tick } from '../test/reminders-fixtures';

// Random orders of launches, failed readings of the saved events, choices and
// saves, checked against rules that hold for every order.
function random(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return (state >>> 8) % below;
  };
}
const ctx = context();
const base = summarySnapshot(
  page({ areaId: 'coacalco', context: 'x', date: 'default' }).items[0]!,
  ctx.area,
  ctx.demo,
);
const now = Date.parse('2026-03-01T12:00:00Z');
const event = (id: string, days: number): EventSnapshot => ({
  ...base,
  event: {
    ...base.event,
    id,
    title: id,
    schedule: {
      kind: 'exact',
      startsAt: new Date(now + days * 86_400_000)
        .toISOString()
        .replace('.000', ''),
      timezone: 'America/Mexico_City',
    },
  },
});
const ids = ['a', 'b', 'c'];
const choices: ReminderChoice[] = ['off', '1-day', 'on-day', '2-hours'];

async function run(seed: number, failingWrites: boolean) {
  const pick = random(seed);
  // Its own numbers, so that the rest happens in the same order without it.
  const failure = random(seed + 1000);
  const { phone, scheduler } = fakeScheduler();
  const rows = new Map(ids.map((id) => [id, JSON.stringify(event(id, 20))]));
  let choice: string | null = '["1-day"]';
  let locked = false;
  function launch() {
    const saved = createSavedStore({
      initialize: async () => {},
      read: async () => {
        if (locked) throw new Error('locked');
        return [...rows].map(([id, snapshot]) => ({ id, snapshot }));
      },
      write: async (changes) => {
        if (failingWrites && failure(2)) throw new Error('full');
        for (const { id, value } of changes)
          if (value) rows.set(id, JSON.stringify(value));
          else rows.delete(id);
      },
    });
    const reminders = createReminders(
      {
        initialize: async () => {},
        read: async () => choice,
        write: async (_: string, value: string) => {
          choice = value;
        },
      },
      saved,
      scheduler,
      () => now,
    );
    void saved.hydrate();
    void reminders.hydrate();
    reminders.open();
    return { saved, reminders };
  }
  let app = launch();
  async function idle() {
    for (let turn = 0; turn < 4; turn++) {
      await tick();
      await app.saved.settled();
      await app.reminders.settled();
    }
  }
  const scheduled = () => [...phone.reminders.values()];
  await idle();
  expect(scheduled()).toHaveLength(3);
  for (let step = 0; step < 40; step++) {
    // Nothing of an earlier step is still to come.
    const quiet = pick(3) > 0;
    if (quiet) await idle();
    const before = scheduled();
    const id = ids[pick(ids.length)]!;
    const action = pick(7);
    if (action === 0) locked = !locked;
    else if (action === 1) {
      await idle();
      app = launch();
    } else if (action === 2)
      app.reminders.choose(choices[pick(choices.length)]!);
    else if (action === 3) app.reminders.open();
    else if (action === 4) app.reminders.retryScheduling();
    else if (action === 5 && pick(3) === 0) {
      // As a row of a later version.
      await idle();
      rows.set(id, '{"event":');
      app = launch();
    } else app.saved.toggle(event(id, 10 + pick(20)));
    if (pick(3)) await idle();
    else continue;
    const state = app.reminders.getSnapshot();
    const { ready, entries, unreadable } = app.saved.getSnapshot();
    const time = state.choice === 'off' ? null : state.choice;
    if (!time) expect(scheduled()).toEqual([]);
    else if (!ready) {
      // Unknown is not empty: nothing is removed, and it is not hidden.
      expect(state.failed).toBe(true);
      if (quiet) expect(scheduled()).toEqual(before);
    } else {
      expect(state.failed).toBe(false);
      // A row that is still broken is known as that.
      for (const [other, raw] of rows)
        if (raw === '{"event":') expect(unreadable).toContain(other);
      const kept = unreadable.map((other) => `mireqo.reminder:${other}`);
      const readable = scheduled().filter((r) => !kept.includes(r.id));
      expect(
        planReminders(Object.values(entries), time, now, readable),
      ).toEqual({ cancel: [], schedule: [] });
      // An event that cannot be read is still saved.
      if (quiet)
        for (const reminder of before)
          if (kept.includes(reminder.id))
            expect(scheduled()).toContainEqual(reminder);
    }
  }
  // Once the events can be read, opening the app is enough.
  locked = false;
  app.reminders.open();
  await idle();
  expect(app.saved.getSnapshot().ready).toBe(true);
  expect(app.reminders.getSnapshot().failed).toBe(false);
  app.reminders.choose('off');
  await idle();
  expect(scheduled()).toEqual([]);
}
test.each(Array.from({ length: 40 }, (_, index) => index + 1))(
  'reminders keep to the rules in random order %i',
  async (seed) => {
    await run(seed, false);
    await run(seed, true);
  },
);
