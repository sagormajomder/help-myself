import { useThemePreference } from '@/context/theme-context';

export function useTheme() {
  return useThemePreference().theme;
}

export function useResolvedColorScheme() {
  return useThemePreference().colorScheme;
}
