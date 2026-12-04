import { SymbolView } from 'expo-symbols';
import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountSyncCard } from '@/components/account-sync-card';
import { BackupRestoreCard } from '@/components/backup-restore-card';
import { PermissionsCard } from '@/components/permissions-card';
import { ThemedText } from '@/components/themed-text';
import { getCardStyle, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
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

export function SettingsModal() {
  const safeInsets = useSafeAreaInsets();
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const {
    settings,
    t,
    settingsModalVisible,
    closeSettingsModal,
    updateSettings,
  } = useFocus();

  const cardStyle = getCardStyle(scheme);

  return (
    <Modal
      visible={settingsModalVisible}
      transparent
      animationType="slide"
      onRequestClose={closeSettingsModal}>
      <View style={styles.overlay}>
        <Pressable
          style={[styles.backdrop, { backgroundColor: theme.overlay }]}
          onPress={closeSettingsModal}
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              paddingBottom: Math.max(safeInsets.bottom, Spacing.three) + Spacing.two,
            },
          ]}>
          <View style={[styles.handle, { backgroundColor: theme.border }]} />

          <View style={styles.sheetHeader}>
            <ThemedText
              type="subtitle"
              style={styles.sheetTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}>
              {t.schedule.settingsTitle}
            </ThemedText>
            <Pressable
              onPress={closeSettingsModal}
              accessibilityRole="button"
              accessibilityLabel={t.common.close}
              style={({ pressed }) => [
                styles.closeBtn,
                { backgroundColor: theme.surfaceElevated },
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={16}
                tintColor={theme.text}
              />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}>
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

            {/* 5. Permissions & Device */}
            <PermissionsCard />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    maxHeight: '90%',
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingTop: 10,
    paddingHorizontal: Spacing.three,
    gap: 12,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  sheetTitle: {
    flex: 1,
    fontSize: 24,
    lineHeight: 34,
    fontWeight: '800',
  },
  closeBtn: {
    flexShrink: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: Spacing.three,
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
