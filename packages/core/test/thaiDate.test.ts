import { bangkokDateKey, formatThaiDate, formatTime } from '../src/index';

describe('Thai date formatting', () => {
  it('formats a date key with Thai weekday and Buddhist year', () => {
    expect(formatThaiDate('2026-12-11')).toBe('ศุกร์ 11 ธ.ค. 2569');
    expect(formatThaiDate('2026-12-14')).toBe('จันทร์ 14 ธ.ค. 2569');
  });
  it('formats 24-hour Bangkok time', () => {
    expect(formatTime('2026-12-11T08:30:00Z')).toBe('15:30');
    expect(formatTime('2026-12-11T17:05:00Z')).toBe('00:05');
  });
  it('date key follows Bangkok midnight', () => {
    expect(bangkokDateKey('2026-12-11T17:30:00Z')).toBe('2026-12-12');
    expect(bangkokDateKey('2026-12-11T16:59:00Z')).toBe('2026-12-11');
  });
});
