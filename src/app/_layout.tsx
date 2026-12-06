import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useMemo } from 'react';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { AuthGateOverlay } from '@/components/auth-gate-screen';
import { AuthSyncProvider } from '@/context/auth-sync-context';
import { FocusProvider } from '@/context/focus-context';
import { ThemePreferenceProvider, useThemePreference } from '@/context/theme-context';

SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  anchor: '(tabs)',
};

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
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="privacy"
              options={{
                headerShown: true,
                title: 'Privacy Policy',
                headerStyle: { backgroundColor: theme.surface },
                headerTintColor: theme.text,
                headerShadowVisible: false,
              }}
            />
          </Stack>
          <AuthGateOverlay />
        </AuthSyncProvider>
      </FocusProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      <RootNavigatorShell />
    </ThemePreferenceProvider>
  );
}
