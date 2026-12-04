import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useMemo } from 'react';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { AuthGateOverlay } from '@/components/auth-gate-screen';
import { SettingsModal } from '@/components/settings-modal';
import { AuthSyncProvider } from '@/context/auth-sync-context';
import { FocusProvider } from '@/context/focus-context';
import { ThemePreferenceProvider, useThemePreference } from '@/context/theme-context';

SplashScreen.preventAutoHideAsync();

function RootNavigatorShell() {
  const { colorScheme, theme } = useThemePreference();

  const navTheme = useMemo(() => {
    const base = colorScheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.primary,
        background: theme.background,
        card: theme.surface,
        text: theme.text,
        border: theme.border,
        notification: theme.primary,
      },
    };
  }, [colorScheme, theme]);

  return (
    <ThemeProvider value={navTheme}>
      <FocusProvider>
        <AuthSyncProvider>
          <AnimatedSplashOverlay />
          <AppTabs />
          <SettingsModal />
          <AuthGateOverlay />
        </AuthSyncProvider>
      </FocusProvider>
    </ThemeProvider>
  );
}

export default function TabLayout() {
  return (
    <ThemePreferenceProvider>
      <RootNavigatorShell />
    </ThemePreferenceProvider>
  );
}
