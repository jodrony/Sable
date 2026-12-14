export type DayPeriod = 'morning' | 'afternoon' | 'night';
export type AmbientPhase = 'morning' | 'afternoon' | 'evening' | 'latenight';
export type SurfaceStyle = 'solid' | 'atmosphere' | 'gradient';
export type GradientId =
  | 'aurora-mineral'
  | 'solstice-clay'
  | 'nordic-dusk'
  | 'sage-ochre'
  | 'velvet-graphite';

export type AtmosphereStageId =
  | 'morning'
  | 'daylight'
  | 'evening-dusk'
  | 'night';

export interface SurfaceAccentTokens {
  accent: string;
  contrast: string;
  surface: string;
  border: string;
  glow: string;
}

export interface AtmosphereThemeSpec {
  base: string;
  wash: string;
  accentTokens: SurfaceAccentTokens;
}

export interface AtmosphereStage {
  id: AtmosphereStageId;
  label: string;
  tone: string;
  startMinutes: number;
  endMinutes: number;
  dark: AtmosphereThemeSpec;
  light: AtmosphereThemeSpec;
}

export const ATMOSPHERE_STAGES: AtmosphereStage[] = [
  {
    id: 'morning',
    label: 'Morning Mist',
    tone: 'Mist Blue',
    startMinutes: 300,
    endMinutes: 659,
    dark: {
      base: '#131B24',
      wash: '#233447',
      accentTokens: {
        accent: '#7AB8E5',
        contrast: '#0B0C0E',
        surface: 'rgba(122, 184, 229, 0.16)',
        border: 'rgba(122, 184, 229, 0.42)',
        glow: 'rgba(122, 184, 229, 0.14)',
      },
    },
    light: {
      base: '#E5ECF3',
      wash: '#CFDDE9',
      accentTokens: {
        accent: '#25639A',
        contrast: '#FFFFFF',
        surface: 'rgba(37, 99, 154, 0.14)',
        border: 'rgba(37, 99, 154, 0.38)',
        glow: 'rgba(37, 99, 154, 0.11)',
      },
    },
  },
  {
    id: 'daylight',
    label: 'Daylight',
    tone: 'Sage Mint',
    startMinutes: 660,
    endMinutes: 1019,
    dark: {
      base: '#131D19',
      wash: '#22382F',
      accentTokens: {
        accent: '#6EC49E',
        contrast: '#0B0C0E',
        surface: 'rgba(110, 196, 158, 0.16)',
        border: 'rgba(110, 196, 158, 0.42)',
        glow: 'rgba(110, 196, 158, 0.14)',
      },
    },
    light: {
      base: '#E5F0EB',
      wash: '#CFE2D9',
      accentTokens: {
        accent: '#236B4C',
        contrast: '#FFFFFF',
        surface: 'rgba(35, 107, 76, 0.14)',
        border: 'rgba(35, 107, 76, 0.38)',
        glow: 'rgba(35, 107, 76, 0.11)',
      },
    },
  },
  {
    id: 'evening-dusk',
    label: 'Evening Dusk',
    tone: 'Dusk Sand',
    startMinutes: 1020,
    endMinutes: 1259,
    dark: {
      base: '#1E1815',
      wash: '#3B2D25',
      accentTokens: {
        accent: '#DFB07A',
        contrast: '#0B0C0E',
        surface: 'rgba(223, 176, 122, 0.16)',
        border: 'rgba(223, 176, 122, 0.42)',
        glow: 'rgba(223, 176, 122, 0.14)',
      },
    },
    light: {
      base: '#F2ECE7',
      wash: '#E5D7CC',
      accentTokens: {
        accent: '#9A5B25',
        contrast: '#FFFFFF',
        surface: 'rgba(154, 91, 37, 0.14)',
        border: 'rgba(154, 91, 37, 0.38)',
        glow: 'rgba(154, 91, 37, 0.11)',
      },
    },
  },
  {
    id: 'night',
    label: 'Night',
    tone: 'Deep Obsidian',
    startMinutes: 1260,
    endMinutes: 299,
    dark: {
      base: '#0E1014',
      wash: '#1B1F27',
      accentTokens: {
        accent: '#D6B48C',
        contrast: '#0B0C0E',
        surface: 'rgba(214, 180, 140, 0.16)',
        border: 'rgba(214, 180, 140, 0.42)',
        glow: 'rgba(214, 180, 140, 0.14)',
      },
    },
    light: {
      base: '#E6E8EC',
      wash: '#D3D7DF',
      accentTokens: {
        accent: '#6E563B',
        contrast: '#FFFFFF',
        surface: 'rgba(110, 86, 59, 0.14)',
        border: 'rgba(110, 86, 59, 0.38)',
        glow: 'rgba(110, 86, 59, 0.11)',
      },
    },
  },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getMinutesSinceMidnight(date: Date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function getAtmosphereStage(minutesOrDate: number | Date = new Date()): AtmosphereStage {
  const raw =
    minutesOrDate instanceof Date ? getMinutesSinceMidnight(minutesOrDate) : minutesOrDate;
  const normalized = ((Math.floor(raw) % 1440) + 1440) % 1440;
  return (
    ATMOSPHERE_STAGES.find((stage) =>
      stage.startMinutes <= stage.endMinutes
        ? normalized >= stage.startMinutes && normalized <= stage.endMinutes
        : normalized >= stage.startMinutes || normalized <= stage.endMinutes
    ) ?? ATMOSPHERE_STAGES[ATMOSPHERE_STAGES.length - 1]
  );
}

/**
 * Pure static multi-stop CSS background for the selected 4-stage atmosphere window.
 * Keeps washes refined so WCAG AA contrast stays crisp on both Dark and Light cards.
 */
export function buildAtmosphereBackground(
  stage: AtmosphereStage,
  theme: 'dark' | 'light'
): string {
  if (theme === 'light') {
    const { base, wash } = stage.light;
    return [
      `radial-gradient(ellipse 115% 66% at 50% -10%, ${wash} 0%, ${hexToRgba(wash, 0.45)} 46%, rgba(245, 243, 238, 0) 86%)`,
      `linear-gradient(180deg, ${base} 0%, #F5F3EE 62%, #EEEAE2 100%)`,
    ].join(', ');
  }

  const { base, wash } = stage.dark;
  return [
    `radial-gradient(ellipse 120% 72% at 50% -8%, ${hexToRgba(wash, 0.94)} 0%, ${hexToRgba(wash, 0.42)} 48%, rgba(7, 7, 9, 0) 84%)`,
    `radial-gradient(ellipse 88% 58% at 90% 96%, ${hexToRgba(wash, 0.45)} 0%, rgba(7, 7, 9, 0) 76%)`,
    `linear-gradient(180deg, ${wash} 0%, ${base} 52%, #0D0E12 100%)`,
  ].join(', ');
}

export interface PresetGradientThemeSpec {
  background: string;
  swatch: [string, string];
  accentTokens: SurfaceAccentTokens;
}

export interface PresetGradient {
  id: GradientId;
  label: string;
  dark: PresetGradientThemeSpec;
  light: PresetGradientThemeSpec;
}

export const PRESET_GRADIENTS: Record<GradientId, PresetGradient> = {
  'aurora-mineral': {
    id: 'aurora-mineral',
    label: 'Aurora Mineral',
    dark: {
      background: [
        'radial-gradient(ellipse 92% 74% at 8% 4%, rgba(34, 144, 132, 0.54) 0%, rgba(34, 144, 132, 0) 72%)',
        'radial-gradient(ellipse 90% 72% at 92% 96%, rgba(196, 158, 108, 0.40) 0%, rgba(196, 158, 108, 0) 72%)',
        'linear-gradient(145deg, #113232 0%, #142220 48%, #282218 100%)',
      ].join(', '),
      swatch: ['#1E5F5A', '#9FD6C2'],
      accentTokens: {
        accent: '#9FD6C2',
        contrast: '#0B0C0E',
        surface: 'rgba(159, 214, 194, 0.17)',
        border: 'rgba(159, 214, 194, 0.44)',
        glow: 'rgba(159, 214, 194, 0.16)',
      },
    },
    light: {
      background: [
        'radial-gradient(ellipse 78% 64% at 8% 6%, rgba(102, 184, 172, 0.44) 0%, rgba(102, 184, 172, 0) 68%)',
        'radial-gradient(ellipse 76% 62% at 92% 94%, rgba(226, 188, 136, 0.48) 0%, rgba(226, 188, 136, 0) 68%)',
        'linear-gradient(145deg, #D5ECE8 0%, #EAEFE9 50%, #F0E3D1 100%)',
      ].join(', '),
      swatch: ['#BEE0DB', '#1F6358'],
      accentTokens: {
        accent: '#1F6358',
        contrast: '#FFFFFF',
        surface: 'rgba(31, 99, 88, 0.15)',
        border: 'rgba(31, 99, 88, 0.40)',
        glow: 'rgba(31, 99, 88, 0.12)',
      },
    },
  },
  'solstice-clay': {
    id: 'solstice-clay',
    label: 'Solstice Clay',
    dark: {
      background: [
        'radial-gradient(ellipse 92% 74% at 8% 4%, rgba(164, 74, 116, 0.50) 0%, rgba(164, 74, 116, 0) 72%)',
        'radial-gradient(ellipse 90% 72% at 92% 96%, rgba(214, 116, 62, 0.48) 0%, rgba(214, 116, 62, 0) 72%)',
        'linear-gradient(145deg, #2E1622 0%, #221515 48%, #341D13 100%)',
      ].join(', '),
      swatch: ['#74334F', '#E6BD82'],
      accentTokens: {
        accent: '#E6BD82',
        contrast: '#0B0C0E',
        surface: 'rgba(230, 189, 130, 0.17)',
        border: 'rgba(230, 189, 130, 0.44)',
        glow: 'rgba(230, 189, 130, 0.16)',
      },
    },
    light: {
      background: [
        'radial-gradient(ellipse 78% 64% at 8% 6%, rgba(210, 152, 178, 0.46) 0%, rgba(210, 152, 178, 0) 68%)',
        'radial-gradient(ellipse 76% 62% at 92% 94%, rgba(232, 168, 128, 0.50) 0%, rgba(232, 168, 128, 0) 68%)',
        'linear-gradient(145deg, #EEDAE2 0%, #F4EAE4 50%, #F3DCCE 100%)',
      ].join(', '),
      swatch: ['#E8C7D4', '#914B1F'],
      accentTokens: {
        accent: '#914B1F',
        contrast: '#FFFFFF',
        surface: 'rgba(145, 75, 31, 0.15)',
        border: 'rgba(145, 75, 31, 0.40)',
        glow: 'rgba(145, 75, 31, 0.12)',
      },
    },
  },
  'nordic-dusk': {
    id: 'nordic-dusk',
    label: 'Nordic Dusk',
    dark: {
      background: [
        'radial-gradient(ellipse 92% 74% at 8% 4%, rgba(72, 108, 190, 0.52) 0%, rgba(72, 108, 190, 0) 72%)',
        'radial-gradient(ellipse 90% 72% at 92% 96%, rgba(78, 162, 194, 0.42) 0%, rgba(78, 162, 194, 0) 72%)',
        'linear-gradient(145deg, #142042 0%, #141C2B 48%, #132C39 100%)',
      ].join(', '),
      swatch: ['#2F4E90', '#E2D6C2'],
      accentTokens: {
        accent: '#E2D6C2',
        contrast: '#0B0C0E',
        surface: 'rgba(226, 214, 194, 0.17)',
        border: 'rgba(226, 214, 194, 0.44)',
        glow: 'rgba(226, 214, 194, 0.16)',
      },
    },
    light: {
      background: [
        'radial-gradient(ellipse 78% 64% at 8% 6%, rgba(146, 172, 224, 0.48) 0%, rgba(146, 172, 224, 0) 68%)',
        'radial-gradient(ellipse 76% 62% at 92% 94%, rgba(138, 198, 222, 0.46) 0%, rgba(138, 198, 222, 0) 68%)',
        'linear-gradient(145deg, #DAE3F5 0%, #EAF0F6 50%, #D5EAF2 100%)',
      ].join(', '),
      swatch: ['#C5D6F0', '#2B4E78'],
      accentTokens: {
        accent: '#2B4E78',
        contrast: '#FFFFFF',
        surface: 'rgba(43, 78, 120, 0.15)',
        border: 'rgba(43, 78, 120, 0.40)',
        glow: 'rgba(43, 78, 120, 0.12)',
      },
    },
  },
  'sage-ochre': {
    id: 'sage-ochre',
    label: 'Sage & Ochre',
    dark: {
      background: [
        'radial-gradient(ellipse 92% 74% at 8% 4%, rgba(92, 148, 98, 0.50) 0%, rgba(92, 148, 98, 0) 72%)',
        'radial-gradient(ellipse 90% 72% at 92% 96%, rgba(196, 152, 74, 0.44) 0%, rgba(196, 152, 74, 0) 72%)',
        'linear-gradient(145deg, #182B1C 0%, #1A1F16 48%, #302816 100%)',
      ].join(', '),
      swatch: ['#3B6440', '#E0C284'],
      accentTokens: {
        accent: '#E0C284',
        contrast: '#0B0C0E',
        surface: 'rgba(224, 194, 132, 0.17)',
        border: 'rgba(224, 194, 132, 0.44)',
        glow: 'rgba(224, 194, 132, 0.16)',
      },
    },
    light: {
      background: [
        'radial-gradient(ellipse 78% 64% at 8% 6%, rgba(154, 196, 158, 0.46) 0%, rgba(154, 196, 158, 0) 68%)',
        'radial-gradient(ellipse 76% 62% at 92% 94%, rgba(224, 196, 132, 0.48) 0%, rgba(224, 196, 132, 0) 68%)',
        'linear-gradient(145deg, #DCEAD9 0%, #ECEEE6 50%, #F0E4C8 100%)',
      ].join(', '),
      swatch: ['#C8DEC7', '#765D22'],
      accentTokens: {
        accent: '#765D22',
        contrast: '#FFFFFF',
        surface: 'rgba(118, 93, 34, 0.15)',
        border: 'rgba(118, 93, 34, 0.40)',
        glow: 'rgba(118, 93, 34, 0.12)',
      },
    },
  },
  'velvet-graphite': {
    id: 'velvet-graphite',
    label: 'Velvet Graphite',
    dark: {
      background: [
        'radial-gradient(ellipse 92% 74% at 8% 4%, rgba(164, 90, 122, 0.46) 0%, rgba(164, 90, 122, 0) 72%)',
        'radial-gradient(ellipse 90% 72% at 92% 96%, rgba(186, 128, 88, 0.44) 0%, rgba(186, 128, 88, 0) 72%)',
        'linear-gradient(145deg, #291A21 0%, #1A1618 48%, #2E211A 100%)',
      ].join(', '),
      swatch: ['#613245', '#DFACBA'],
      accentTokens: {
        accent: '#DFACBA',
        contrast: '#0B0C0E',
        surface: 'rgba(223, 172, 186, 0.17)',
        border: 'rgba(223, 172, 186, 0.44)',
        glow: 'rgba(223, 172, 186, 0.16)',
      },
    },
    light: {
      background: [
        'radial-gradient(ellipse 78% 64% at 8% 6%, rgba(206, 158, 178, 0.44) 0%, rgba(206, 158, 178, 0) 68%)',
        'radial-gradient(ellipse 76% 62% at 92% 94%, rgba(222, 186, 156, 0.46) 0%, rgba(222, 186, 156, 0) 68%)',
        'linear-gradient(145deg, #ECE0E5 0%, #F2EDE9 50%, #EFE0D3 100%)',
      ].join(', '),
      swatch: ['#E4CBD5', '#7A3E54'],
      accentTokens: {
        accent: '#7A3E54',
        contrast: '#FFFFFF',
        surface: 'rgba(122, 62, 84, 0.15)',
        border: 'rgba(122, 62, 84, 0.40)',
        glow: 'rgba(122, 62, 84, 0.12)',
      },
    },
  },
};

export const PRESET_GRADIENT_LIST: PresetGradient[] = Object.values(PRESET_GRADIENTS);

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
