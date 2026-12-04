import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { getCardStyle, Radius } from '@/constants/theme';
import { useAuthSync } from '@/context/auth-sync-context';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import { formatClockTime } from '@/utils/schedule-calculator';

export function AccountSyncCard() {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const { t } = useFocus();
  const {
    authState,
    syncStatus,
    needsReconnect,
    authBusy,
    signInWithGoogleAccount,
    reconnectGoogleAccount,
    syncNow,
    signOut,
    deleteCloudData,
  } = useAuthSync();

  const cardStyle = getCardStyle(scheme);
  const isGoogle = authState.mode === 'google' && authState.user !== null;

  const handleSignOutPress = () => {
    Alert.alert(t.auth.signOutConfirmTitle, t.auth.signOutConfirmBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.auth.signOut,
        style: 'destructive',
        onPress: () => void signOut(),
      },
    ]);
  };

  const handleDeleteCloudPress = () => {
    Alert.alert(t.auth.deleteCloudConfirmTitle, t.auth.deleteCloudConfirmBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.auth.deleteCloudConfirmAction,
        style: 'destructive',
        onPress: () => void deleteCloudData(),
      },
    ]);
  };

  if (!isGoogle) {
    return (
      <View style={[styles.card, cardStyle]}>
        <View style={styles.sectionHeader}>
          <View style={[styles.sectionIcon, { backgroundColor: theme.primarySoft }]}>
            <SymbolView
              name={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }}
              size={18}
              tintColor={theme.primary}
            />
          </View>
          <View style={styles.sectionTitleWrap}>
            <ThemedText
              type="smallBold"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}>
              {t.auth.accountSectionTitle}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
              {t.auth.guestTitle}
            </ThemedText>
          </View>
          <View style={[styles.pill, { backgroundColor: theme.surfaceElevated }]}>
            <ThemedText style={[styles.pillText, { color: theme.textSecondary }]} numberOfLines={1}>
              {t.auth.guestBadge}
            </ThemedText>
          </View>
        </View>

        <ThemedText type="small" themeColor="textSecondary">
          {Platform.OS === 'web' ? t.auth.webUnsupported : t.auth.guestDesc}
        </ThemedText>

        {Platform.OS !== 'web' && (
          <Pressable
            disabled={authBusy}
            onPress={() => void signInWithGoogleAccount()}
            style={({ pressed }) => [
              styles.googleActionBtn,
              { backgroundColor: theme.primary },
              (pressed || authBusy) && styles.pressed,
            ]}>
            {authBusy ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <View style={styles.btnRow}>
                <View style={styles.googleBadge}>
                  <ThemedText style={[styles.googleG, { color: theme.primary }]}>G</ThemedText>
                </View>
                <ThemedText
                  style={styles.googleActionText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}>
                  {t.auth.signInToSave}
                </ThemedText>
              </View>
            )}
          </Pressable>
        )}
      </View>
    );
  }

  const user = authState.user!;
  const initials = (user.name || user.email || 'G').slice(0, 1).toUpperCase();

  let statusText = t.auth.syncStatusSynced;
  let badgeText = t.auth.syncedBadge;
  let statusColor: string = theme.success;
  let statusBg: string = theme.successSoft;
  if (needsReconnect) {
    statusText = t.auth.reconnectNeededStatus;
    badgeText = t.auth.syncStatusError;
    statusColor = theme.danger;
    statusBg = theme.dangerSoft;
  } else if (syncStatus === 'syncing') {
    statusText = t.auth.syncStatusSyncing;
    badgeText = t.auth.syncingBadge;
    statusColor = theme.primary;
    statusBg = theme.primarySoft;
  } else if (syncStatus === 'offline') {
    statusText = t.auth.syncStatusOffline;
    badgeText = t.auth.syncStatusOffline.split('·')[0].trim();
    statusColor = theme.warning;
    statusBg = theme.warningSoft;
  } else if (syncStatus === 'error') {
    statusText = t.auth.syncStatusError;
    badgeText = t.auth.syncStatusError;
    statusColor = theme.danger;
    statusBg = theme.dangerSoft;
  } else if (authState.pendingSync) {
    statusText = t.auth.syncStatusPending;
    statusColor = theme.warning;
    statusBg = theme.warningSoft;
  }

  return (
    <View style={[styles.card, cardStyle]}>
      <View style={styles.sectionHeader}>
        {user.photoUrl ? (
          <Image source={{ uri: user.photoUrl }} style={styles.avatar} contentFit="cover" />
        ) : (
          <View style={[styles.avatarFallback, { backgroundColor: theme.primarySoft }]}>
            <ThemedText style={[styles.avatarInitial, { color: theme.primary }]}>
              {initials}
            </ThemedText>
          </View>
        )}
        <View style={styles.sectionTitleWrap}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {user.name || user.email}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {user.email}
          </ThemedText>
        </View>
        <View style={[styles.pill, { backgroundColor: statusBg }]}>
          <ThemedText style={[styles.pillText, { color: statusColor }]} numberOfLines={1}>
            {badgeText}
          </ThemedText>
        </View>
      </View>

      <View style={[styles.syncInfoBox, { backgroundColor: theme.surfaceElevated }]}>
        <ThemedText
          type="small"
          style={{ color: statusColor, fontWeight: '600', flexShrink: 1 }}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.82}>
          {statusText}
        </ThemedText>
        <ThemedText
          type="small"
          themeColor="textSecondary"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.82}>
          {authState.lastSyncedAt
            ? `${t.auth.lastSynced}: ${formatClockTime(authState.lastSyncedAt)}`
            : t.auth.neverSynced}
        </ThemedText>
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          disabled={syncStatus === 'syncing' || authBusy}
          onPress={() => void (needsReconnect ? reconnectGoogleAccount() : syncNow())}
          style={({ pressed }) => [
            styles.secondaryBtn,
            { backgroundColor: needsReconnect ? theme.primary : theme.primarySoft },
            (pressed || syncStatus === 'syncing' || authBusy) && styles.pressed,
          ]}>
          {syncStatus === 'syncing' || (authBusy && needsReconnect) ? (
            <ActivityIndicator size="small" color={needsReconnect ? '#FFFFFF' : theme.primary} />
          ) : (
            <ThemedText
              style={[
                styles.secondaryBtnText,
                { color: needsReconnect ? '#FFFFFF' : theme.primary },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}>
              {needsReconnect ? t.auth.reconnectGoogle : t.auth.syncNow}
            </ThemedText>
          )}
        </Pressable>

        <Pressable
          disabled={authBusy}
          onPress={handleSignOutPress}
          style={({ pressed }) => [
            styles.secondaryBtn,
            { backgroundColor: theme.surfaceElevated },
            (pressed || authBusy) && styles.pressed,
          ]}>
          <ThemedText
            style={[styles.secondaryBtnText, { color: theme.text }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}>
            {t.auth.signOut}
          </ThemedText>
        </Pressable>
      </View>

      {Platform.OS !== 'web' && (
        <Pressable
          disabled={authBusy || syncStatus === 'syncing'}
          onPress={handleDeleteCloudPress}
          style={({ pressed }) => [
            styles.deleteCloudBtn,
            { backgroundColor: theme.dangerSoft },
            (pressed || authBusy || syncStatus === 'syncing') && styles.pressed,
          ]}>
          {authBusy && !needsReconnect ? (
            <ActivityIndicator size="small" color={theme.danger} />
          ) : (
            <ThemedText
              style={[styles.deleteCloudBtnText, { color: theme.danger }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}>
              {t.auth.deleteCloudBtn}
            </ThemedText>
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sectionIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  pill: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 17,
    fontWeight: '800',
  },
  syncInfoBox: {
    borderRadius: Radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  googleActionBtn: {
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  googleBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  googleG: {
    fontWeight: '800',
    fontSize: 13,
    lineHeight: 16,
  },
  googleActionText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    flexShrink: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  deleteCloudBtn: {
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteCloudBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.75,
  },
});
