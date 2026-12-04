import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { getCardStyle } from '@/constants/theme';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';

export function SettingsButton() {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const { t, openSettingsModal, hasMissingPermissions } = useFocus();
  const cardStyle = getCardStyle(scheme);

  return (
    <Pressable
      onPress={openSettingsModal}
      accessibilityRole="button"
      accessibilityLabel={t.schedule.settingsTitle}
      style={({ pressed }) => [
        styles.button,
        cardStyle,
        pressed && styles.pressed,
      ]}>
      <SymbolView
        name={{ ios: 'gearshape', android: 'settings', web: 'settings' }}
        size={19}
        tintColor={theme.text}
      />
      {hasMissingPermissions && (
        <View style={[styles.badgeDot, { backgroundColor: theme.danger }]} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  badgeDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
