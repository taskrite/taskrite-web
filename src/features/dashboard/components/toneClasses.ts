export type ThemeMode = 'light' | 'dark';
type Tone = 'green' | 'amber' | 'red' | 'slate';

const TONE_CLASSES: Record<ThemeMode, Record<Tone, string>> = {
  light: {
    green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    red: 'border-red-200 bg-red-50 text-red-700',
    slate: 'border-slate-200 bg-slate-50 text-slate-700',
  },
  dark: {
    green: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200',
    amber: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
    red: 'border-red-400/20 bg-red-400/10 text-red-200',
    slate: 'border-slate-700 bg-slate-900 text-slate-300',
  },
};

/** Border, background and text of a softly coloured chip or button. */
export function softTone(theme: ThemeMode, tone: Tone) {
  return TONE_CLASSES[theme][tone];
}
