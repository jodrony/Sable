export type DayPeriod = 'morning' | 'afternoon' | 'night';

export function getDayPeriod(hour: number): DayPeriod {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 12) return 'morning';
  if (normalized >= 12 && normalized < 18) return 'afternoon';
  return 'night';
}

export const TODAY_ATMOSPHERE_GRADIENTS: Record<DayPeriod, string> = {
  // Morning (5:00–11:59): Cool mist-pearl & soft sky
  morning: [
    'radial-gradient(ellipse 88% 48% at 50% -6%, rgba(196, 222, 236, 0.13) 0%, rgba(196, 222, 236, 0.045) 45%, rgba(7, 7, 9, 0) 78%)',
    'radial-gradient(ellipse 64% 34% at 78% 6%, rgba(226, 232, 238, 0.055) 0%, rgba(7, 7, 9, 0) 70%)',
  ].join(', '),
  // Afternoon (12:00–17:59): Clean neutral silver-slate
  afternoon:
    'radial-gradient(ellipse 88% 48% at 50% -6%, rgba(205, 214, 224, 0.12) 0%, rgba(205, 214, 224, 0.04) 45%, rgba(7, 7, 9, 0) 78%)',
  // Evening / Night (18:00–4:59): Warm muted dusk-sand & soft pearl
  night: [
    'radial-gradient(ellipse 88% 48% at 50% -6%, rgba(224, 202, 184, 0.13) 0%, rgba(224, 202, 184, 0.045) 45%, rgba(7, 7, 9, 0) 78%)',
    'radial-gradient(ellipse 64% 34% at 78% 6%, rgba(232, 224, 216, 0.05) 0%, rgba(7, 7, 9, 0) 70%)',
  ].join(', '),
};
