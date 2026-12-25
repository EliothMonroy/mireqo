import {
  addDays,
  addMonths,
  monthWeeks,
  pickDay,
  remainingRange,
} from './calendar';

test('day and month arithmetic crosses month, year and leap boundaries', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addMonths('2026-12', 1)).toBe('2027-01');
  expect(addMonths('2027-01', -1)).toBe('2026-12');
});
test('month grid starts weeks on Monday and keeps every day once', () => {
  const weeks = monthWeeks('2027-02'); // 1 February 2027 is a Monday.
  expect(weeks).toHaveLength(4);
  expect(weeks[0]![0]).toBe('2027-02-01');
  expect(weeks[3]![6]).toBe('2027-02-28');
  const january = monthWeeks('2027-01');
  expect(january[0]).toEqual([
    null,
    null,
    null,
    null,
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ]);
  expect(january.flat().filter(Boolean)).toHaveLength(31);
  expect(january.every((week) => week.length === 7)).toBe(true);
});
test('one tap picks a day, a later tap makes a range and any other tap restarts', () => {
  const single = pickDay(null, '2026-12-30');
  expect(single).toEqual({ from: '2026-12-30', to: '2026-12-30' });
  const range = pickDay(single, '2027-01-02');
  expect(range).toEqual({ from: '2026-12-30', to: '2027-01-02' });
  expect(pickDay(range, '2027-01-05')).toEqual({
    from: '2027-01-05',
    to: '2027-01-05',
  });
  expect(pickDay(single, '2026-12-29').from).toBe('2026-12-29');
  expect(pickDay(single, '2026-12-30')).toEqual(single);
});
test('a range spans at most 366 days counting both ends', () => {
  const single = pickDay(null, '2027-01-01');
  expect(pickDay(single, '2028-01-01').to).toBe('2028-01-01');
  expect(pickDay(single, '2028-01-02')).toEqual({
    from: '2028-01-02',
    to: '2028-01-02',
  });
});
test('a range loses the days that have passed', () => {
  const range = { from: '2026-12-31', to: '2027-01-02' };
  expect(remainingRange(range, '2026-12-31')).toEqual(range);
  expect(remainingRange(range, '2027-01-01')).toEqual({
    from: '2027-01-01',
    to: '2027-01-02',
  });
  expect(remainingRange(range, '2027-01-03')).toBeNull();
  expect(remainingRange(null, '2026-12-31')).toBeNull();
});
