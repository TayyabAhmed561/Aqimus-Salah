import {
  CalculationMethod,
  CalculationParameters,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  Shafaq,
} from 'adhan';
import { METHOD_DEFAULTS } from './content.js';
import type { ConcreteMethodId, LocatedSettings, MethodId, Settings } from './settings.js';

/**
 * Above this |latitude| the automatic high-latitude rule is "seventh of the
 * night", as adhan's `HighLatitudeRule.recommended()` has it. Below it,
 * "middle of the night" is only a safety bound and changes nothing.
 */
export const HIGH_LATITUDE = 48;

type HighLatitudeRuleId = Settings['hlr'];
type ConcreteHighLatitudeRuleId = Exclude<HighLatitudeRuleId, 'auto'>;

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
  jakim: {
    label: 'JAKIM, Malaysia (Subuh 18°)',
    // Malaysia moved Subuh from 20° to 18° in 2019; Isyak stays 18°. Otherwise as MUIS.
    params: () => Object.assign(CalculationMethod.Singapore(), { fajrAngle: 18 }),
  },
  turkey: { label: 'Diyanet, Türkiye', params: () => CalculationMethod.Turkey() },
  france15: {
    label: 'France, 15°',
    params: () => new CalculationParameters('Other', 15, 15),
  },
  uoif: {
    label: 'Musulmans de France (UOIF), 12°',
    params: () => new CalculationParameters('Other', 12, 12),
  },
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

const HIGH_LATITUDE_RULES: Record<
  ConcreteHighLatitudeRuleId,
  CalculationParameters['highLatitudeRule']
> = {
  mid: HighLatitudeRule.MiddleOfTheNight,
  sev: HighLatitudeRule.SeventhOfTheNight,
  ang: HighLatitudeRule.TwilightAngle,
};

/** Resolve `auto` to a concrete method by country code. */
export function resolveMethod(method: MethodId, cc: string): ConcreteMethodId {
  if (method !== 'auto') return method;
  return METHOD_DEFAULTS.byCountry[cc] ?? METHOD_DEFAULTS.fallback;
}

/** Hanafi Asr is suggested where most people follow the Hanafi madhab; the user can change it. */
export function suggestedAsr(cc: string): Settings['asr'] {
  return METHOD_DEFAULTS.hanafiAsr.includes(cc) ? 'han' : 'std';
}

/** Resolve an `auto` high-latitude rule by latitude (both hemispheres). */
export function resolveHighLatitudeRule(
  hlr: HighLatitudeRuleId,
  lat: number,
): ConcreteHighLatitudeRuleId {
  if (hlr !== 'auto') return hlr;
  return Math.abs(lat) > HIGH_LATITUDE ? 'sev' : 'mid';
}

/**
 * The settings a calendar link carries: every `auto` choice written as what it
 * resolves to today. Country defaults can then improve without moving anyone's
 * existing calendar.
 */
export function pinChoices(s: LocatedSettings): LocatedSettings {
  return {
    ...s,
    method: resolveMethod(s.method, s.cc),
    hlr: resolveHighLatitudeRule(s.hlr, s.lat),
  };
}

/**
 * The reverse, for editing: a choice that equals what `auto` would pick today
 * goes back to `auto`, so it follows the location if the city changes. A
 * choice that differs (a pinned old default, or the user's own) stays as is.
 */
export function unpinChoices(s: Settings): Settings {
  const autoHlr = s.lat === null ? null : resolveHighLatitudeRule('auto', s.lat);
  return {
    ...s,
    method: s.method === resolveMethod('auto', s.cc) ? 'auto' : s.method,
    hlr: s.hlr === autoHlr ? 'auto' : s.hlr,
  };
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

  params.highLatitudeRule = HIGH_LATITUDE_RULES[resolveHighLatitudeRule(s.hlr, s.lat)];

  // Inside the polar circles sunrise/sunset may not exist; use the nearest latitude where they do.
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;

  params.adjustments = { ...s.adj };
  return params;
}
