export type DayPeriod = 'morning' | 'afternoon' | 'night';
export type AmbientPhase = 'morning' | 'afternoon' | 'evening' | 'latenight';

export function getDayPeriod(hour: number): DayPeriod {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 12) return 'morning';
  if (normalized >= 12 && normalized < 18) return 'afternoon';
  return 'night';
}

export function getAmbientPhase(hour: number): AmbientPhase {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized <= 10) return 'morning';
  if (normalized >= 11 && normalized <= 16) return 'afternoon';
  if (normalized >= 17 && normalized <= 20) return 'evening';
  return 'latenight';
}

export const AMBIENT_PHASE_GRADIENTS: Record<AmbientPhase, string> = {
  // Morning (05:00–10:59): ultra-subtle warm brushed-sand top radial glow (4–8%)
  morning:
    'radial-gradient(ellipse 90% 52% at 50% -6%, rgba(218, 198, 170, 0.068) 0%, rgba(218, 198, 170, 0.025) 45%, rgba(7, 7, 9, 0) 78%)',
  // Afternoon (11:00–16:59): crisp titanium-slate ambient tint
  afternoon:
    'radial-gradient(ellipse 90% 52% at 50% -6%, rgba(180, 198, 218, 0.065) 0%, rgba(180, 198, 218, 0.024) 45%, rgba(7, 7, 9, 0) 78%)',
  // Evening (17:00–20:59): muted warm amber/dusk edge glow
  evening:
    'radial-gradient(ellipse 90% 52% at 50% -6%, rgba(216, 172, 134, 0.072) 0%, rgba(216, 172, 134, 0.026) 45%, rgba(7, 7, 9, 0) 78%)',
  // Late Night (21:00–04:59): deep obsidian-indigo moonlight tint
  latenight:
    'radial-gradient(ellipse 90% 52% at 50% -6%, rgba(148, 163, 212, 0.065) 0%, rgba(148, 163, 212, 0.022) 45%, rgba(7, 7, 9, 0) 78%)',
};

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
