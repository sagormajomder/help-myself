import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Platform } from 'react-native';

import { Colors, type ThemePalette } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { loadSettings } from '@/services/storage-service';
import type { AppThemeMode } from '@/types/focus';

export type ResolvedColorScheme = 'light' | 'dark';

interface ThemePreferenceContextValue {
  themeMode: AppThemeMode;
  colorScheme: ResolvedColorScheme;
  theme: ThemePalette;
  setThemeMode: (mode: AppThemeMode) => void;
}

const ThemePreferenceContext = createContext<ThemePreferenceContextValue | null>(null);

export function ThemePreferenceProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<AppThemeMode>('system');

  // Hydrate initial themeMode early before FocusProvider finishes full init
  useEffect(() => {
    let active = true;
    void loadSettings().then((s) => {
      if (active && s.themeMode) {
        setThemeMode(s.themeMode);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const colorScheme: ResolvedColorScheme = useMemo(() => {
    if (themeMode === 'light') return 'light';
    if (themeMode === 'dark') return 'dark';
    return systemScheme === 'dark' ? 'dark' : 'light';
  }, [systemScheme, themeMode]);

  const theme = Colors[colorScheme];

  // Sync native OS appearance & root window background
  useEffect(() => {
    if (Platform.OS !== 'web') {
      try {
        if (typeof Appearance.setColorScheme === 'function') {
          Appearance.setColorScheme(themeMode === 'system' ? 'auto' : themeMode);
        }
      } catch {
        // Ignore on platforms where override is unsupported
      }
    }
    void SystemUI.setBackgroundColorAsync(theme.background).catch(() => undefined);
  }, [colorScheme, theme.background, themeMode]);

  const value = useMemo<ThemePreferenceContextValue>(
    () => ({
      themeMode,
      colorScheme,
      theme,
      setThemeMode,
    }),
    [colorScheme, theme, themeMode]
  );

  return (
    <ThemePreferenceContext.Provider value={value}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemePreferenceContext.Provider>
  );
}

export function useThemePreference(): ThemePreferenceContextValue {
  const ctx = useContext(ThemePreferenceContext);
  const systemScheme = useColorScheme();
  if (!ctx) {
    const fallbackScheme: ResolvedColorScheme = systemScheme === 'dark' ? 'dark' : 'light';
    return {
      themeMode: 'system',
      colorScheme: fallbackScheme,
      theme: Colors[fallbackScheme],
      setThemeMode: () => {},
    };
  }
  return ctx;
}
