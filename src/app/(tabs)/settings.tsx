import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { useCallback } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountSyncCard } from '@/components/account-sync-card';
import { BackupRestoreCard } from '@/components/backup-restore-card';
import { BatteryTipCard, PermissionsCard } from '@/components/permissions-card';
import { PrivacySummaryCard } from '@/components/privacy-summary-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  BottomTabInset,
  getCardStyle,
  MaxContentWidth,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import type { AppThemeMode } from '@/types/focus';

const THEME_OPTIONS: {
  value: AppThemeMode;
  name: React.ComponentProps<typeof SymbolView>['name'];
}[] = [
  { value: 'system', name: { ios: 'circle.lefthalf.filled', android: 'contrast', web: 'contrast' } },
  { value: 'light', name: { ios: 'sun.max.fill', android: 'light_mode', web: 'light_mode' } },
  { value: 'dark', name: { ios: 'moon.fill', android: 'dark_mode', web: 'dark_mode' } },
];

export default function SettingsScreen() {
  const safeInsets = useSafeAreaInsets();
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const cardStyle = getCardStyle(scheme);
  const { settings, t, updateSettings, refreshPermissions, openGuide } = useFocus();

  useFocusEffect(
    useCallback(() => {
      void refreshPermissions();
    }, [refreshPermissions])
  );

  const topPadding = Platform.OS === 'web' ? Spacing.six + 24 : safeInsets.top + Spacing.two;
  const bottomPadding = safeInsets.bottom + BottomTabInset + Spacing.four;

  return (
    <ThemedView style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPadding, paddingBottom: bottomPadding },
        ]}>
        <View style={styles.inner}>
          <View style={styles.headerRow}>
            <ThemedText
              type="subtitle"
              style={styles.screenTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}>
              {t.schedule.settingsTitle}
            </ThemedText>
          </View>

          {/* 0. Unapproved Permissions Warning (Top of Settings when missing) */}
          <PermissionsCard variant="settings" />

          {/* 1. Account & Cloud Sync */}
          <AccountSyncCard />

          {/* 2. Appearance & Language */}
          <View style={[styles.card, cardStyle]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, { backgroundColor: theme.accentPurpleSoft }]}>
                <SymbolView
                  name={{ ios: 'paintbrush.fill', android: 'palette', web: 'palette' }}
                  size={16}
                  tintColor={theme.accentPurple}
                />
              </View>
              <ThemedText
                type="smallBold"
                style={styles.sectionHeaderTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}>
                {t.schedule.appearanceTitle}
              </ThemedText>
            </View>

            {/* Theme Mode 3-way Segmented Control */}
            <View style={styles.fieldBlock}>
              <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                {t.theme.label}
              </ThemedText>
              <View style={[styles.segmentedTrack, { backgroundColor: theme.surfaceElevated }]}>
                {THEME_OPTIONS.map((opt) => {
                  const selected = settings.themeMode === opt.value;
                  const label = t.theme[opt.value];
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => void updateSettings({ themeMode: opt.value })}
                      style={[
                        styles.segmentBtn,
                        selected && {
                          backgroundColor: theme.primary,
                        },
                      ]}>
                      <SymbolView
                        name={opt.name}
                        size={14}
                        tintColor={selected ? '#FFFFFF' : theme.textSecondary}
                      />
                      <ThemedText
                        style={[
                          styles.segmentText,
                          { color: selected ? '#FFFFFF' : theme.text },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.75}>
                        {label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            {/* Language Switch */}
            <View style={styles.settingRow}>
              <ThemedText
                style={styles.settingLabel}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}>
                {t.schedule.languageLabel}
              </ThemedText>
              <View style={styles.langToggle}>
                <Pressable
                  onPress={() => void updateSettings({ language: 'en' })}
                  style={[
                    styles.langBtn,
                    {
                      backgroundColor:
                        settings.language === 'en' ? theme.primary : theme.surfaceElevated,
                    },
                  ]}>
                  <ThemedText
                    style={{
                      color: settings.language === 'en' ? '#FFFFFF' : theme.text,
                      fontWeight: '700',
                      fontSize: 13,
                    }}
                    numberOfLines={1}>
                    English
                  </ThemedText>
                </Pressable>
                <Pressable
                  onPress={() => void updateSettings({ language: 'bn' })}
                  style={[
                    styles.langBtn,
                    {
                      backgroundColor:
                        settings.language === 'bn' ? theme.primary : theme.surfaceElevated,
                    },
                  ]}>
                  <ThemedText
                    style={{
                      color: settings.language === 'bn' ? '#FFFFFF' : theme.text,
                      fontWeight: '700',
                      fontSize: 13,
                    }}
                    numberOfLines={1}>
                    বাংলা
                  </ThemedText>
                </Pressable>
              </View>
            </View>
          </View>

          {/* 3. Focus & Alarms */}
          <View style={[styles.card, cardStyle]}>
            <View style={styles.sectionHeader}>
              <View style={[styles.sectionIcon, { backgroundColor: theme.primarySoft }]}>
                <SymbolView
                  name={{ ios: 'bell.badge.fill', android: 'notifications', web: 'notifications' }}
                  size={16}
                  tintColor={theme.primary}
                />
              </View>
              <ThemedText
                type="smallBold"
                style={styles.sectionHeaderTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}>
                {t.schedule.focusAlarmsTitle}
              </ThemedText>
            </View>

            <View style={styles.settingRow}>
              <View style={styles.settingTextWrap}>
                <ThemedText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                  {t.schedule.autoContinueLabel}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t.schedule.autoContinueDesc}
                </ThemedText>
              </View>
              <Switch
                value={settings.autoContinue}
                trackColor={{ false: theme.border, true: theme.primary }}
                onValueChange={(v) => void updateSettings({ autoContinue: v })}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.settingRow}>
              <ThemedText
                style={styles.settingLabel}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}>
                {t.schedule.soundLabel}
              </ThemedText>
              <Switch
                value={settings.soundEnabled}
                trackColor={{ false: theme.border, true: theme.primary }}
                onValueChange={(v) => void updateSettings({ soundEnabled: v })}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.settingRow}>
              <View style={styles.settingTextWrap}>
                <ThemedText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                  {t.schedule.voiceLabel}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t.schedule.voiceDesc}
                </ThemedText>
              </View>
              <Switch
                value={settings.voiceEnabled}
                trackColor={{ false: theme.border, true: theme.primary }}
                onValueChange={(v) => void updateSettings({ voiceEnabled: v })}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border }]} />

            <View style={styles.settingRow}>
              <ThemedText
                style={styles.settingLabel}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}>
                {t.schedule.vibrationLabel}
              </ThemedText>
              <Switch
                value={settings.vibrationEnabled}
                trackColor={{ false: theme.border, true: theme.primary }}
                onValueChange={(v) => void updateSettings({ vibrationEnabled: v })}
              />
            </View>
          </View>

          {/* 4. Data Backup & Restore */}
          <BackupRestoreCard />

          {/* 5. App Guide & Welcome Tour */}
          <Pressable
            onPress={openGuide}
            accessibilityRole="button"
            accessibilityLabel={t.auth.guideOpenBtn}
            style={({ pressed }) => [
              styles.card,
              cardStyle,
              pressed && { opacity: 0.78 },
            ]}>
            <View style={styles.settingRow}>
              <View style={[styles.sectionIcon, { backgroundColor: theme.primarySoft }]}>
                <SymbolView
                  name={{ ios: 'book.fill', android: 'menu_book', web: 'menu_book' }}
                  size={16}
                  tintColor={theme.primary}
                />
              </View>
              <View style={styles.settingTextWrap}>
                <ThemedText type="smallBold" numberOfLines={1}>
                  {t.auth.guideOpenBtn}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {t.auth.guideOpenDesc}
                </ThemedText>
              </View>
              <SymbolView
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={16}
                tintColor={theme.textSecondary}
              />
            </View>
          </Pressable>

          {/* 6. Privacy Policy Summary */}
          <PrivacySummaryCard />

          {/* 7. Battery Optimization Tip (Android) */}
          <BatteryTipCard />
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  screenTitle: {
    flex: 1,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: '800',
  },
  card: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  sectionHeaderTitle: {
    flex: 1,
  },
  sectionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  fieldBlock: {
    gap: 8,
  },
  segmentedTrack: {
    flexDirection: 'row',
    borderRadius: Radius.md,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
    paddingVertical: 9,
    borderRadius: Radius.sm,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
  divider: {
    height: 1,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  settingLabel: {
    flex: 1,
  },
  settingTextWrap: {
    flex: 1,
    gap: 2,
  },
  langToggle: {
    flexDirection: 'row',
    flexShrink: 0,
    gap: 8,
  },
  langBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
});
