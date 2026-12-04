import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { getCardStyle, Radius } from '@/constants/theme';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import {
  requestExactAlarmPermission,
  requestNotificationPermission,
} from '@/services/notification-service';

export function PermissionsCard() {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const {
    t,
    notificationsGranted,
    exactAlarmGranted,
    hasMissingPermissions,
    setNotificationsGrantedState,
    setExactAlarmGrantedState,
  } = useFocus();

  if (!hasMissingPermissions) {
    return null;
  }

  const cardStyle = getCardStyle(scheme);

  const handleRequestNotifications = async () => {
    const granted = await requestNotificationPermission();
    setNotificationsGrantedState(granted);
  };

  const handleRequestExactAlarm = async () => {
    const result = await requestExactAlarmPermission();
    setExactAlarmGrantedState(result.granted);
    if (!result.granted && (result.reason === 'not_declared' || result.reason === 'error')) {
      const message =
        result.reason === 'not_declared'
          ? t.schedule.exactAlarmRebuildBody
          : t.schedule.exactAlarmMissing;
      Alert.alert(t.schedule.permissionsTitle, message, [
        {
          text: t.schedule.openSettings,
          onPress: () => void Linking.openSettings(),
        },
        { text: t.today.alarmModal.dismiss },
      ]);
    }
  };

  return (
    <View style={[styles.card, cardStyle]}>
      <View style={styles.headerRow}>
        <View style={[styles.iconBox, { backgroundColor: theme.warningSoft }]}>
          <SymbolView
            name={{ ios: 'exclamationmark.shield.fill', android: 'security', web: 'security' }}
            size={16}
            tintColor={theme.warning}
          />
        </View>
        <ThemedText type="smallBold" style={styles.headerTitle} numberOfLines={1}>
          {t.schedule.permissionsTitle}
        </ThemedText>
      </View>

      <View style={styles.row}>
        <ThemedText type="small" style={styles.rowText}>
          {notificationsGranted ? t.schedule.notificationsOk : t.schedule.notificationsMissing}
        </ThemedText>
        {!notificationsGranted && (
          <Pressable
            style={[styles.btn, { backgroundColor: theme.primary }]}
            onPress={() => void handleRequestNotifications()}>
            <ThemedText style={styles.btnText} numberOfLines={1}>
              {t.schedule.requestPermission}
            </ThemedText>
          </Pressable>
        )}
      </View>

      {Platform.OS === 'android' && (
        <View style={styles.row}>
          <ThemedText type="small" style={styles.rowText}>
            {exactAlarmGranted ? t.schedule.exactAlarmOk : t.schedule.exactAlarmMissing}
          </ThemedText>
          {!exactAlarmGranted && (
            <Pressable
              style={[styles.btn, { backgroundColor: theme.primary }]}
              onPress={() => void handleRequestExactAlarm()}>
              <ThemedText style={styles.btnText} numberOfLines={1}>
                {t.schedule.requestPermission}
              </ThemedText>
            </Pressable>
          )}
        </View>
      )}

      <View style={[styles.tipBox, { backgroundColor: theme.surfaceElevated }]}>
        <ThemedText type="smallBold">{t.schedule.batteryTipTitle}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {t.schedule.batteryTipBody}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    flex: 1,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  rowText: {
    flex: 1,
  },
  btn: {
    flexShrink: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  tipBox: {
    borderRadius: Radius.md,
    padding: 12,
    gap: 4,
  },
});
