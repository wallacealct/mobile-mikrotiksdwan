// Tokens visuais copiados de public/assets/css/monitor-pwa.css (PWA Alert Monitor).
export type ColorScheme = 'light' | 'dark';

export type ThemeColors = {
  brand: string;
  brandStrong: string;
  brandSoft: string;
  onBrand: string;
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  danger: string;
  dangerSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
  success: string;
  successSoft: string;
  neutral: string;
};

export const colors: Record<ColorScheme, ThemeColors> = {
  light: {
    brand: '#ff7707',
    brandStrong: '#d66100',
    brandSoft: 'rgba(255, 119, 7, 0.12)',
    onBrand: '#ffffff',
    bg: '#f6f3f0',
    surface: '#ffffff',
    surface2: '#faf7f4',
    border: '#ebe4dd',
    borderStrong: '#d8cbbf',
    text: '#1f1c19',
    textMuted: '#6d655d',
    danger: '#d92d3a',
    dangerSoft: 'rgba(217, 45, 58, 0.1)',
    warning: '#d66100',
    warningSoft: 'rgba(214, 97, 0, 0.12)',
    info: '#2f6fd1',
    infoSoft: 'rgba(47, 111, 209, 0.1)',
    success: '#1f9d55',
    successSoft: 'rgba(31, 157, 85, 0.12)',
    neutral: '#7a7470',
  },
  dark: {
    brand: '#ff8a2a',
    brandStrong: '#ffa35a',
    brandSoft: 'rgba(255, 138, 42, 0.16)',
    onBrand: '#1a1008',
    bg: '#111010',
    surface: '#1b1a19',
    surface2: '#242221',
    border: '#302d2a',
    borderStrong: '#4a4541',
    text: '#f3efeb',
    textMuted: '#aaa29a',
    danger: '#ff6b74',
    dangerSoft: 'rgba(255, 107, 116, 0.14)',
    warning: '#ffa04d',
    warningSoft: 'rgba(255, 160, 77, 0.14)',
    info: '#7aa7ff',
    infoSoft: 'rgba(122, 167, 255, 0.14)',
    success: '#4ccf83',
    successSoft: 'rgba(76, 207, 131, 0.14)',
    neutral: '#a49d97',
  },
};

export const radius = { md: 14, sm: 10, pill: 999 } as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

// Nunito via @expo-google-fonts/nunito (carregada no layout raiz).
export const fonts = {
  regular: 'Nunito_400Regular',
  semibold: 'Nunito_600SemiBold',
  bold: 'Nunito_700Bold',
  extrabold: 'Nunito_800ExtraBold',
} as const;

export type Theme = {
  scheme: ColorScheme;
  colors: ThemeColors;
};
