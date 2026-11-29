/** Display helpers shared by the settings screen, /today and /travel. Pure. */

export function formatTime(instant: Date, tz: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: tz,
  }).format(instant);
}

/** [30, 10] → "Reminders 30 and 10 min before"; [0] → "Reminder at the start". */
export function describeAlarms(alarms: number[]): string {
  if (alarms.length === 0) return 'No reminder';
  const before = alarms.filter((m) => m > 0);
  const parts = [
    before.length ? `${before.join(before.length === 2 ? ' and ' : ', ')} min before` : '',
    alarms.includes(0) ? 'at the start' : '',
  ].filter(Boolean);
  return `${alarms.length === 1 ? 'Reminder' : 'Reminders'} ${parts.join(' and ')}`;
}
