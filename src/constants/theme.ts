import '@/global.css';

import { Platform, type ViewStyle } from 'react-native';

export const Colors = {
  light: {
    text: '#1B1726',
    textSecondary: '#5E5873',
    textMuted: '#908AA6',
    background: '#FAF7F2',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#EFEBF8',
    surface: '#FFFFFF',
    surfaceElevated: '#F3EFE9',
    border: '#E7E1D8',
    primary: '#5B4EFF',
    primarySoft: 'rgba(91, 78, 255, 0.12)',
    success: '#0B8A5B',
    successSoft: 'rgba(11, 138, 91, 0.12)',
    warning: '#E06D06',
    warningSoft: 'rgba(224, 109, 6, 0.13)',
    danger: '#E11D48',
    dangerSoft: 'rgba(225, 29, 72, 0.11)',
    accentPurple: '#8B3DFF',
    accentPurpleSoft: 'rgba(139, 61, 255, 0.12)',
    teal: '#0891B2',
    tealSoft: 'rgba(8, 145, 178, 0.12)',
    coral: '#F9603E',
    coralSoft: 'rgba(249, 96, 62, 0.13)',
    overlay: 'rgba(27, 23, 38, 0.52)',
  },
  dark: {
    text: '#F8F7FF',
    textSecondary: '#A8A3C7',
    textMuted: '#6E698F',
    background: '#0F1021',
    backgroundElement: '#181A33',
    backgroundSelected: '#25284D',
    surface: '#181A33',
    surfaceElevated: '#222547',
    border: '#2F3460',
    primary: '#685CFF',
    primarySoft: 'rgba(104, 92, 255, 0.22)',
    success: '#10A872',
    successSoft: 'rgba(16, 168, 114, 0.20)',
    warning: '#F59E0B',
    warningSoft: 'rgba(245, 158, 11, 0.20)',
    danger: '#FB4D6D',
    dangerSoft: 'rgba(251, 77, 109, 0.18)',
    accentPurple: '#A78BFA',
    accentPurpleSoft: 'rgba(167, 139, 250, 0.20)',
    teal: '#22D3EE',
    tealSoft: 'rgba(34, 211, 238, 0.18)',
    coral: '#FF785A',
    coralSoft: 'rgba(255, 120, 90, 0.20)',
    overlay: 'rgba(8, 9, 20, 0.74)',
  },
} as const;

export type ThemePalette = typeof Colors.light | typeof Colors.dark;
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export function getCardStyle(scheme: 'light' | 'dark'): ViewStyle {
  const palette = Colors[scheme];
  return {
    backgroundColor: palette.surface,
    borderColor: palette.border,
    borderWidth: 1,
    ...(scheme === 'light'
      ? {
          shadowColor: '#2A1E4D',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.06,
          shadowRadius: 10,
          elevation: 2,
        }
      : {
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.24,
          shadowRadius: 8,
          elevation: 2,
        }),
  };
}

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
