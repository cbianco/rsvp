import { languageOf } from './i18n.js';

export const defaults = {
  language: 'it',
  wpm: 250,
  comma: 1.5,
  period: 2,
  red: true,
  alignment: 'letter',
  theme: 'auto'
};

export const rates = { min: 150, max: 750, step: 25 };
export const pauses = [1, 1.5, 2, 2.5, 3];

export function preferences(values) {
  const { language, wpm, comma, period, red, alignment, theme } = values;
  return {
    language: languageOf(language),
    wpm: Number.isInteger(wpm) && wpm >= rates.min && wpm <= rates.max && wpm % rates.step === 0
      ? wpm : defaults.wpm,
    comma: pauses.includes(comma) ? comma : defaults.comma,
    period: pauses.includes(period) ? period : defaults.period,
    red: typeof red === 'boolean' ? red : defaults.red,
    alignment: alignment === 'word' ? 'word' : defaults.alignment,
    theme: ['light', 'dark'].includes(theme) ? theme : defaults.theme
  };
}
