import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { getCardStyle, Radius } from '@/constants/theme';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';

interface PermissionsCardProps {
  variant?: 'settings' | 'inline';
}

export function PermissionsCard({ variant = 'settings' }: PermissionsCardProps) {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const {
    t,
    notificationsGranted,
    exactAlarmGranted,
    hasMissingPermissions,
    requestNotificationsWithSync,
    requestExactAlarmWithSync,
  } = useFocus();

  if (!hasMissingPermissions) {
    return null;
  }

  const cardStyle = getCardStyle(scheme);
  const showNotifRow = !notificationsGranted;
  const showExactRow = Platform.OS === 'android' && !exactAlarmGranted;

  if (!showNotifRow && !showExactRow) {
    return null;
  }

  const handleRequestNotifications = async () => {
    await requestNotificationsWithSync(true);
  };

  const handleRequestExactAlarm = async () => {
    const result = await requestExactAlarmWithSync();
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

  if (variant === 'inline') {
    return (
      <View
        style={[
          styles.inlineCard,
          {
            backgroundColor: theme.warningSoft,
            borderColor: theme.warning + '45',
          },
        ]}>
        <View style={styles.inlineHeader}>
          <SymbolView
            name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
            size={15}
            tintColor={theme.warning}
          />
          <ThemedText
            type="smallBold"
            style={[styles.inlineTitle, { color: theme.warning }]}
            numberOfLines={2}>
            {t.schedule.inlinePermissionWarn}
          </ThemedText>
        </View>

        {showNotifRow && (
          <View style={styles.row}>
            <ThemedText type="small" style={styles.rowText}>
              {t.schedule.notificationsMissing}
            </ThemedText>
            <Pressable
              style={[styles.btn, { backgroundColor: theme.primary }]}
              onPress={() => void handleRequestNotifications()}>
              <ThemedText style={styles.btnText} numberOfLines={1}>
                {t.schedule.requestPermission}
              </ThemedText>
            </Pressable>
          </View>
        )}

        {showExactRow && (
          <View style={styles.row}>
            <ThemedText type="small" style={styles.rowText}>
              {t.schedule.exactAlarmMissing}
            </ThemedText>
            <Pressable
              style={[styles.btn, { backgroundColor: theme.primary }]}
              onPress={() => void handleRequestExactAlarm()}>
              <ThemedText style={styles.btnText} numberOfLines={1}>
                {t.schedule.requestPermission}
              </ThemedText>
            </Pressable>
          </View>
        )}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        cardStyle,
        { borderColor: theme.warning + '55' },
      ]}>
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

      {showNotifRow && (
        <View style={styles.row}>
          <ThemedText type="small" style={styles.rowText}>
            {t.schedule.notificationsMissing}
          </ThemedText>
          <Pressable
            style={[styles.btn, { backgroundColor: theme.primary }]}
            onPress={() => void handleRequestNotifications()}>
            <ThemedText style={styles.btnText} numberOfLines={1}>
              {t.schedule.requestPermission}
            </ThemedText>
          </Pressable>
        </View>
      )}

      {showExactRow && (
        <View style={styles.row}>
          <ThemedText type="small" style={styles.rowText}>
            {t.schedule.exactAlarmMissing}
          </ThemedText>
          <Pressable
            style={[styles.btn, { backgroundColor: theme.primary }]}
            onPress={() => void handleRequestExactAlarm()}>
            <ThemedText style={styles.btnText} numberOfLines={1}>
              {t.schedule.requestPermission}
            </ThemedText>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function BatteryTipCard() {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const { t } = useFocus();

  if (Platform.OS !== 'android') {
    return null;
  }

  const cardStyle = getCardStyle(scheme);

  return (
    <View style={[styles.card, cardStyle]}>
      <View style={styles.headerRow}>
        <View style={[styles.iconBox, { backgroundColor: theme.tealSoft }]}>
          <SymbolView
            name={{ ios: 'battery.100', android: 'battery_charging_full', web: 'battery_charging_full' }}
            size={16}
            tintColor={theme.teal}
          />
        </View>
        <ThemedText type="smallBold" style={styles.headerTitle} numberOfLines={1}>
          {t.schedule.batteryTipTitle}
        </ThemedText>
      </View>

      <ThemedText type="small" themeColor="textSecondary">
        {t.schedule.batteryTipBody}
      </ThemedText>

      <Pressable
        onPress={() => void Linking.openSettings()}
        style={({ pressed }) => [
          styles.settingsLinkBtn,
          { backgroundColor: theme.surfaceElevated },
          pressed && { opacity: 0.75 },
        ]}>
        <SymbolView
          name={{ ios: 'gearshape.fill', android: 'settings', web: 'settings' }}
          size={14}
          tintColor={theme.primary}
        />
        <ThemedText style={[styles.settingsLinkText, { color: theme.primary }]} numberOfLines={1}>
          {t.schedule.openAppInfo}
        </ThemedText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  inlineCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  inlineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  inlineTitle: {
    flex: 1,
    fontSize: 13,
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
  settingsLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
  },
  settingsLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
