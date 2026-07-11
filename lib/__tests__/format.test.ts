import { capitalize, formatDuration, parseServerDate, timeAgo } from '../format';

describe('parseServerDate', () => {
  it('treats naive timestamps as UTC', () => {
    expect(parseServerDate('2026-07-11T10:00:00').toISOString()).toBe(
      '2026-07-11T10:00:00.000Z',
    );
  });

  it('respects explicit UTC and offsets', () => {
    expect(parseServerDate('2026-07-11T10:00:00Z').toISOString()).toBe(
      '2026-07-11T10:00:00.000Z',
    );
    expect(parseServerDate('2026-07-11T12:00:00+02:00').toISOString()).toBe(
      '2026-07-11T10:00:00.000Z',
    );
  });
});

describe('timeAgo', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-11T12:00:00Z'));
  });
  afterEach(() => jest.useRealTimers());

  it.each([
    ['2026-07-11T11:59:30', 'just now'],
    ['2026-07-11T11:45:00', '15 min ago'],
    ['2026-07-11T09:00:00', '3 hr ago'],
    ['2026-07-08T12:00:00', '3 days ago'],
  ])('%s -> %s', (iso, expected) => {
    expect(timeAgo(iso)).toBe(expected);
  });
});

describe('formatDuration', () => {
  it('formats seconds, minutes, and hours', () => {
    expect(formatDuration('2026-07-11T10:00:00', '2026-07-11T10:00:45')).toBe('45 s');
    expect(formatDuration('2026-07-11T10:00:00', '2026-07-11T10:04:00')).toBe('4 min');
    expect(formatDuration('2026-07-11T10:00:00', '2026-07-11T11:12:00')).toBe('1 hr 12 min');
  });
});

describe('capitalize', () => {
  it('uppercases the first letter only', () => {
    expect(capitalize('fall')).toBe('Fall');
    expect(capitalize('')).toBe('');
  });
});
