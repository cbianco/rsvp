import { languageOf } from './i18n.js';

export const defaults = {
  language: 'it',
  wpm: 250,
  comma: 1.5,
  period: 2,
  red: true,
  alignment: 'letter',
  theme: 'auto',
  focus: false,
  guides: false,
  focusSize: 72,
  focusBackground: 'theme',
  fullscreen: false,
  hideCursor: true
};

export const rates = { min: 150, max: 750, step: 25 };
export const pauses = [1, 1.5, 2, 2.5, 3];
export const focusSizes = [40, 48, 56, 64, 72, 80, 96, 112, 128];

export function preferences(values) {
  const { language, wpm, comma, period, alignment, theme, focusSize, focusBackground } = values;
  const toggle = key => typeof values[key] === 'boolean' ? values[key] : defaults[key];
  return {
    language: languageOf(language),
    wpm: Number.isInteger(wpm) && wpm >= rates.min && wpm <= rates.max && wpm % rates.step === 0
      ? wpm : defaults.wpm,
    comma: pauses.includes(comma) ? comma : defaults.comma,
    period: pauses.includes(period) ? period : defaults.period,
    red: toggle('red'),
    alignment: alignment === 'word' ? 'word' : defaults.alignment,
    theme: ['light', 'dark'].includes(theme) ? theme : defaults.theme,
    focus: toggle('focus'),
    guides: toggle('guides'),
    focusSize: focusSizes.includes(focusSize) ? focusSize : defaults.focusSize,
    focusBackground: ['ivory', 'charcoal', 'black'].includes(focusBackground)
      ? focusBackground : defaults.focusBackground,
    fullscreen: toggle('fullscreen'),
    hideCursor: toggle('hideCursor')
  };
}
