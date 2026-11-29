import { describe, expect, it } from 'vitest';
import { describeAlarms, formatTime } from '../src/scripts/format.js';

describe('describeAlarms', () => {
  it('reads naturally for every reminder combination', () => {
    expect(describeAlarms([])).toBe('No reminder');
    expect(describeAlarms([30, 10])).toBe('Reminders 30 and 10 min before');
    expect(describeAlarms([10])).toBe('Reminder 10 min before');
    expect(describeAlarms([0])).toBe('Reminder at the start');
    expect(describeAlarms([30, 10, 0])).toBe('Reminders 30 and 10 min before and at the start');
    expect(describeAlarms([60, 30, 10])).toBe('Reminders 60, 30, 10 min before');
  });
});

describe('formatTime', () => {
  it('shows the time at the location, not the browser', () => {
    const instant = new Date('2027-03-14T17:28:00Z');
    expect(formatTime(instant, 'America/Toronto', 'en-GB')).toBe('13:28');
    expect(formatTime(instant, 'Asia/Kolkata', 'en-GB')).toBe('22:58');
  });
});
