import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  Shafaq,
} from 'adhan';
import { METHOD_DEFAULTS } from './content.js';
import type { ConcreteMethodId, LocatedSettings, MethodId } from './settings.js';

/** Above this |latitude| the high-latitude rule matters; adhan's `recommended()` is used. */
export const HIGH_LATITUDE = 48;

interface MethodSpec {
  label: string;
  params: () => CalculationParameters;
}

export const METHODS: Record<ConcreteMethodId, MethodSpec> = {
  isna: {
    label: 'ISNA (Islamic Society of North America)',
    params: () => CalculationMethod.NorthAmerica(),
  },
  mwl: { label: 'Muslim World League', params: () => CalculationMethod.MuslimWorldLeague() },
  umm_al_qura: { label: 'Umm al-Qura, Makkah', params: () => CalculationMethod.UmmAlQura() },
  egyptian: {
    label: 'Egyptian General Authority of Survey',
    params: () => CalculationMethod.Egyptian(),
  },
  karachi: {
    label: 'University of Islamic Sciences, Karachi',
    params: () => CalculationMethod.Karachi(),
  },
  dubai: { label: 'Dubai', params: () => CalculationMethod.Dubai() },
  qatar: { label: 'Qatar', params: () => CalculationMethod.Qatar() },
  kuwait: { label: 'Kuwait', params: () => CalculationMethod.Kuwait() },
  singapore: { label: 'Singapore (MUIS)', params: () => CalculationMethod.Singapore() },
  turkey: { label: 'Diyanet, Türkiye', params: () => CalculationMethod.Turkey() },
  tehran: { label: 'Institute of Geophysics, Tehran', params: () => CalculationMethod.Tehran() },
  moonsighting: {
    label: 'Moonsighting Committee Worldwide',
    params: () => CalculationMethod.MoonsightingCommittee(),
  },
  jafari: {
    label: 'Jaʿfarī (Shia Ithna Ashari)',
    // Not an adhan preset: Fajr 16°, Isha 14°, Maghrib 4° below the horizon.
    // TODO(VERIFY): compare against a published Jaʿfarī timetable.
    params: () => new CalculationParameters('Other', 16, 14, 0, 4),
  },
};

const FIXED_HIGH_LAT_RULES = {
  mid: HighLatitudeRule.MiddleOfTheNight,
  sev: HighLatitudeRule.SeventhOfTheNight,
  ang: HighLatitudeRule.TwilightAngle,
} as const;

/** Resolve `auto` to a concrete method by country code. */
export function resolveMethod(method: MethodId, cc: string): ConcreteMethodId {
  if (method !== 'auto') return method;
  return METHOD_DEFAULTS.byCountry[cc] ?? METHOD_DEFAULTS.fallback;
}

/** Build adhan parameters from user settings. Pure. */
export function buildParams(s: LocatedSettings): CalculationParameters {
  const method = resolveMethod(s.method, s.cc);
  const params = METHODS[method].params();

  params.madhab = s.asr === 'han' ? Madhab.Hanafi : Madhab.Shafi;

  if (s.isha === 'late') {
    if (method === 'moonsighting') params.shafaq = Shafaq.Abyad;
    // Interval-based methods (Umm al-Qura, Qatar) have no Isha angle to raise.
    else if (params.ishaInterval === 0) params.ishaAngle = Math.max(params.ishaAngle, 18);
  }

  // adhan's recommended() only checks latitude > 48, so pass |lat| to cover the south.
  params.highLatitudeRule =
    s.hlr === 'auto'
      ? HighLatitudeRule.recommended(new Coordinates(Math.abs(s.lat), s.lng))
      : FIXED_HIGH_LAT_RULES[s.hlr];

  // Inside the polar circles sunrise/sunset may not exist; use the nearest latitude where they do.
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;

  params.adjustments = { ...s.adj };
  return params;
}
