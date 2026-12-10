const TZ = 'Asia/Bangkok';

const keyFormat = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const thaiFormat = new Intl.DateTimeFormat('th-TH-u-ca-buddhist', {
  timeZone: TZ,
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** 'YYYY-MM-DD' of the instant in Bangkok time. */
export function bangkokDateKey(iso: string): string {
  const parts = keyFormat.formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** '2026-12-11' → 'ศุกร์ 11 ธ.ค. 2569' */
export function formatThaiDate(dateKey: string): string {
  // Noon Bangkok keeps the calendar day stable whatever the runtime's timezone.
  const parts = thaiFormat.formatToParts(new Date(`${dateKey}T12:00:00+07:00`));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  const weekday = get('weekday').replace(/^วัน/, '');
  return `${weekday} ${get('day')} ${get('month')} ${get('year')}`;
}

/** 24-hour Bangkok time, e.g. '15:30' */
export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}
