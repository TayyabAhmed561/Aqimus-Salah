import { describe, expect, it } from 'vitest';
import {
  hijriParts,
  isNoFastReminderDay,
  isRamadan,
  isWhiteDay,
  parseIsoDate,
} from '../src/index.js';

const d = parseIsoDate;

describe('hijri (Umm al-Qura)', () => {
  it('Ramadan 1448 runs 2027-02-08 to 2027-03-08', () => {
    expect(isRamadan(d('2027-02-07'))).toBe(false);
    expect(hijriParts(d('2027-02-08'))).toEqual({ year: 1448, month: 9, day: 1 });
    expect(isRamadan(d('2027-03-08'))).toBe(true);
    expect(isRamadan(d('2027-03-09'))).toBe(false);
    expect(hijriParts(d('2027-03-09'))).toEqual({ year: 1448, month: 10, day: 1 });
  });

  it('detects white days (13–15)', () => {
    // 1 Ramadan 1448 = 2027-02-08, so 13 Ramadan = 2027-02-20.
    expect(isWhiteDay(d('2027-02-19'))).toBe(false);
    expect(isWhiteDay(d('2027-02-20'))).toBe(true);
    expect(isWhiteDay(d('2027-02-22'))).toBe(true);
    expect(isWhiteDay(d('2027-02-23'))).toBe(false);
  });

  it('flags Eid al-Fitr as a no-fast-reminder day', () => {
    expect(isNoFastReminderDay(d('2027-03-09'))).toBe(true);
    expect(isNoFastReminderDay(d('2027-03-10'))).toBe(false);
  });
});
