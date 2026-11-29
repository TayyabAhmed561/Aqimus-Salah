import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  Shafaq,
} from 'adhan';
import { METHOD_DEFAULTS, type MethodDefaults } from './content.js';
import type { ConcreteMethodId, MethodId, Settings } from './settings.js';

/** Above this |latitude| the high-latitude rule matters; adhan's `recommended()` is used. */
export const HIGH_LATITUDE = 48;

export const METHOD_LABELS: Record<ConcreteMethodId, string> = {
  isna: 'ISNA (Islamic Society of North America)',
  mwl: 'Muslim World League',
  umm_al_qura: 'Umm al-Qura, Makkah',
  egyptian: 'Egyptian General Authority of Survey',
  karachi: 'University of Islamic Sciences, Karachi',
  dubai: 'Dubai',
  qatar: 'Qatar',
  kuwait: 'Kuwait',
  singapore: 'Singapore (MUIS)',
  turkey: 'Diyanet, Türkiye',
  tehran: 'Institute of Geophysics, Tehran',
  moonsighting: 'Moonsighting Committee Worldwide',
  jafari: 'Jaʿfarī (Shia Ithna Ashari)',
};

/** Resolve `auto` to a concrete method by country code. */
export function resolveMethod(
  method: MethodId,
  cc: string,
  defaults: MethodDefaults = METHOD_DEFAULTS,
): ConcreteMethodId {
  if (method !== 'auto') return method;
  return defaults.byCountry[cc.toUpperCase()] ?? defaults.fallback;
}

function baseParams(method: ConcreteMethodId): CalculationParameters {
  switch (method) {
    case 'isna':
      return CalculationMethod.NorthAmerica();
    case 'mwl':
      return CalculationMethod.MuslimWorldLeague();
    case 'umm_al_qura':
      return CalculationMethod.UmmAlQura();
    case 'egyptian':
      return CalculationMethod.Egyptian();
    case 'karachi':
      return CalculationMethod.Karachi();
    case 'dubai':
      return CalculationMethod.Dubai();
    case 'qatar':
      return CalculationMethod.Qatar();
    case 'kuwait':
      return CalculationMethod.Kuwait();
    case 'singapore':
      return CalculationMethod.Singapore();
    case 'turkey':
      return CalculationMethod.Turkey();
    case 'tehran':
      return CalculationMethod.Tehran();
    case 'moonsighting':
      return CalculationMethod.MoonsightingCommittee();
    case 'jafari':
      // Not an adhan preset. Fajr 16°, Isha 14°, Maghrib 4° below the horizon.
      // TODO(VERIFY): compare against a published Jaʿfarī timetable.
      return new CalculationParameters('Other', 16, 14, 0, 4);
  }
}

/** Build adhan parameters from user settings. Pure. */
export function buildParams(settings: Settings, defaults?: MethodDefaults): CalculationParameters {
  const method = resolveMethod(settings.method, settings.cc, defaults);
  const params = baseParams(method);
  const lat = settings.lat ?? 0;

  params.madhab = settings.asr === 'han' ? Madhab.Hanafi : Madhab.Shafi;

  if (settings.isha === 'late') {
    if (method === 'moonsighting') {
      params.shafaq = Shafaq.Abyad;
    } else if (params.ishaInterval === 0 && params.ishaAngle < 18) {
      params.ishaAngle = 18;
    }
    // Interval-based methods (Umm al-Qura, Qatar) are left unchanged.
  }

  switch (settings.hlr) {
    case 'mid':
      params.highLatitudeRule = HighLatitudeRule.MiddleOfTheNight;
      break;
    case 'sev':
      params.highLatitudeRule = HighLatitudeRule.SeventhOfTheNight;
      break;
    case 'ang':
      params.highLatitudeRule = HighLatitudeRule.TwilightAngle;
      break;
    case 'auto':
      // adhan's recommended() only checks latitude > 48, so mirror it for the south.
      params.highLatitudeRule = HighLatitudeRule.recommended(
        new Coordinates(Math.abs(lat), settings.lng ?? 0),
      );
      break;
  }

  // Inside the polar circles sunrise/sunset may not exist; use the nearest latitude where they do.
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;

  params.adjustments = { ...settings.adj };
  return params;
}
