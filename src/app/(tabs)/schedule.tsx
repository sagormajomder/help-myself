import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PermissionsCard } from '@/components/permissions-card';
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
import { formatCompactDurationText } from '@/i18n/translations';
import type { FocusProfile } from '@/types/focus';
import { formatMinuteOfDay } from '@/utils/schedule-calculator';

const DEFAULT_ACTIVE_DAYS = [0, 1, 2, 3, 4, 5, 6];
const FOCUS_PRESETS = [25, 30, 45, 60, 90];
const REST_PRESETS = [0, 5, 10, 15];

function minuteToDate(minuteOfDay: number): Date {
  const d = new Date();
  d.setHours(Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
  return d;
}

export default function ScheduleScreen() {
  const safeInsets = useSafeAreaInsets();
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const cardStyle = getCardStyle(scheme);
  const {
    settings,
    t,
    profiles,
    activeProfile,
    notificationsGranted,
    refreshPermissions,
    requestNotificationsWithSync,
    saveProfile,
    deleteProfile,
  } = useFocus();

  const [draftMode, setDraftMode] = useState<'existing' | 'new_unsaved'>('existing');
  const [editingId, setEditingId] = useState(activeProfile.id);
  const [draftOverrides, setDraftOverrides] = useState<{
    name?: string;
    startMinute?: number;
    endMinute?: number;
    focusText?: string;
    restText?: string;
    activeDays?: number[];
  }>({});

  const [pickerTarget, setPickerTarget] = useState<'start' | 'end' | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refreshPermissions();
    }, [refreshPermissions])
  );

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const savedMatch = useMemo(
    () =>
      draftMode === 'existing'
        ? (profiles.find((p) => p.id === editingId) ?? activeProfile)
        : undefined,
    [activeProfile, draftMode, editingId, profiles]
  );

  const effectiveEditingId = draftMode === 'existing' && savedMatch ? savedMatch.id : editingId;
  const name = draftOverrides.name ?? savedMatch?.name ?? `${t.schedule.newProfileDefault} ${profiles.length + 1}`;
  const startMinute = draftOverrides.startMinute ?? savedMatch?.startMinuteOfDay ?? 9 * 60;
  const endMinute = draftOverrides.endMinute ?? savedMatch?.endMinuteOfDay ?? 17 * 60;
  const focusText = draftOverrides.focusText ?? String(savedMatch?.focusMinutes ?? 45);
  const restText = draftOverrides.restText ?? String(savedMatch?.restMinutes ?? 5);
  const activeDays = useMemo(
    () => draftOverrides.activeDays ?? savedMatch?.activeDays ?? DEFAULT_ACTIVE_DAYS,
    [draftOverrides.activeDays, savedMatch?.activeDays]
  );

  const isDirty = useMemo(() => {
    if (draftMode === 'new_unsaved') return true;
    if (!savedMatch) return false;
    return (
      name.trim() !== savedMatch.name ||
      startMinute !== savedMatch.startMinuteOfDay ||
      endMinute !== savedMatch.endMinuteOfDay ||
      focusText !== String(savedMatch.focusMinutes) ||
      restText !== String(savedMatch.restMinutes) ||
      activeDays.join(',') !== savedMatch.activeDays.join(',')
    );
  }, [activeDays, draftMode, endMinute, focusText, name, restText, savedMatch, startMinute]);

  const populateFormFromProfile = useCallback((selected: FocusProfile) => {
    setDraftMode('existing');
    setEditingId(selected.id);
    setDraftOverrides({});
  }, []);

  const topPadding = Platform.OS === 'web' ? Spacing.six + 24 : safeInsets.top + Spacing.two;
  const bottomPadding = safeInsets.bottom + BottomTabInset + Spacing.four;

  const isOvernight = endMinute <= startMinute;

  const summary = useMemo(() => {
    const windowMins =
      endMinute > startMinute
        ? endMinute - startMinute
        : 1440 - startMinute + endMinute;
    const parsedFocus = Number.parseInt(focusText, 10);
    const parsedRest = Number.parseInt(restText, 10);
    const focusNum = Number.isFinite(parsedFocus) && parsedFocus >= 1 ? parsedFocus : 1;
    const restNum = Number.isFinite(parsedRest) && parsedRest >= 0 ? parsedRest : 0;
    const cycleSpan = focusNum + restNum;
    const estCycles = Math.max(1, Math.floor((windowMins + restNum) / cycleSpan));
    return { windowMins, estCycles };
  }, [endMinute, focusText, restText, startMinute]);

  const handleCreateNewProfile = () => {
    const newId = `profile-${Date.now()}`;
    setDraftMode('new_unsaved');
    setEditingId(newId);
    setDraftOverrides({
      name: `${t.schedule.newProfileDefault} ${profiles.length + 1}`,
      startMinute: 9 * 60,
      endMinute: 17 * 60,
      focusText: '45',
      restText: '5',
      activeDays: [0, 1, 2, 3, 4, 5, 6],
    });
    setFeedbackMsg(null);
  };

  const handleDiscardDraft = () => {
    Alert.alert(t.schedule.discardConfirmTitle, t.schedule.discardConfirmBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.schedule.discardConfirmAction,
        style: 'destructive',
        onPress: () => {
          const fallback = savedMatch ?? activeProfile;
          populateFormFromProfile(fallback);
        },
      },
    ]);
  };

  const handleSelectProfileChip = (selected: FocusProfile) => {
    if (draftMode === 'existing' && selected.id === effectiveEditingId) return;
    if (isDirty) {
      Alert.alert(t.schedule.discardConfirmTitle, t.schedule.discardConfirmBody, [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.schedule.discardConfirmAction,
          style: 'destructive',
          onPress: () => populateFormFromProfile(selected),
        },
      ]);
      return;
    }
    populateFormFromProfile(selected);
  };

  const handleTimeChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setPickerTarget(null);
    }
    if (event.type === 'dismissed' || !selectedDate || !pickerTarget) return;
    const mins = selectedDate.getHours() * 60 + selectedDate.getMinutes();
    if (pickerTarget === 'start') {
      setDraftOverrides((prev) => ({ ...prev, startMinute: mins }));
    } else {
      setDraftOverrides((prev) => ({ ...prev, endMinute: mins }));
    }
  };

  const adjustTimeStep = (target: 'start' | 'end', deltaMinutes: number) => {
    const normalize = (val: number) => ((val % 1440) + 1440) % 1440;
    if (target === 'start') {
      setDraftOverrides((prev) => ({
        ...prev,
        startMinute: normalize((prev.startMinute ?? startMinute) + deltaMinutes),
      }));
    } else {
      setDraftOverrides((prev) => ({
        ...prev,
        endMinute: normalize((prev.endMinute ?? endMinute) + deltaMinutes),
      }));
    }
  };

  const toggleDay = (dayIndex: number) => {
    const base = draftOverrides.activeDays ?? activeDays;
    const nextDays = base.includes(dayIndex)
      ? base.length > 1
        ? base.filter((d) => d !== dayIndex)
        : base
      : [...base, dayIndex].sort((a, b) => a - b);
    setDraftOverrides((prev) => ({ ...prev, activeDays: nextDays }));
  };

  const performSave = async (startImmediately: boolean, focusNum: number, restNum: number) => {
    const trimmedName = name.trim() || t.schedule.newProfileDefault;
    const shouldBeActive = startImmediately ? true : (savedMatch?.isActive ?? false);

    await saveProfile(
      {
        id: effectiveEditingId,
        name: trimmedName,
        startMinuteOfDay: startMinute,
        endMinuteOfDay: endMinute,
        focusMinutes: focusNum,
        restMinutes: restNum,
        activeDays,
        isActive: shouldBeActive,
      },
      startImmediately
    );
    setDraftMode('existing');
    setEditingId(effectiveEditingId);
    setDraftOverrides({});

    if (startImmediately) {
      router.navigate('/');
      return;
    }

    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setFeedbackMsg(t.schedule.savedToast);
    feedbackTimerRef.current = setTimeout(() => {
      setFeedbackMsg(null);
      feedbackTimerRef.current = null;
    }, 3000);
  };

  const handleSave = async (startImmediately: boolean) => {
    const focusNum = Number.parseInt(focusText, 10);
    const restNum = Number.parseInt(restText, 10);

    if (!Number.isFinite(focusNum) || focusNum < 1 || !Number.isFinite(restNum) || restNum < 0) {
      Alert.alert(t.appName, t.schedule.validationError);
      return;
    }

    if (startImmediately && Platform.OS !== 'web' && !notificationsGranted) {
      Alert.alert(t.today.permissionPromptTitle, t.today.permissionPromptBody, [
        { text: t.common.cancel, style: 'cancel' },
        {
          text: t.today.permissionPromptContinue,
          onPress: () => void performSave(true, focusNum, restNum),
        },
        {
          text: t.today.permissionPromptAllow,
          onPress: () => {
            void requestNotificationsWithSync(true).finally(() => {
              void performSave(true, focusNum, restNum);
            });
          },
        },
      ]);
      return;
    }

    await performSave(startImmediately, focusNum, restNum);
  };

  return (
    <ThemedView style={styles.root}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPadding, paddingBottom: bottomPadding },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          <View style={styles.headerRow}>
            <ThemedText
              type="subtitle"
              style={styles.screenTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}>
              {t.schedule.title}
            </ThemedText>
          </View>

          {/* Live Schedule Summary Banner */}
          <View
            style={[
              styles.summaryBanner,
              { backgroundColor: theme.primarySoft, borderColor: theme.primary + '38' },
            ]}>
            <View style={styles.summaryCol}>
              <ThemedText
                type="small"
                style={{ color: theme.primary, fontWeight: '600' }}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.schedule.summaryWindow}
              </ThemedText>
              <ThemedText
                type="smallBold"
                style={{ color: theme.primary, fontSize: 16 }}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {formatCompactDurationText(summary.windowMins, settings.language)}
              </ThemedText>
            </View>
            <View style={[styles.summaryDivider, { backgroundColor: theme.primary + '38' }]} />
            <View style={styles.summaryCol}>
              <ThemedText
                type="small"
                style={{ color: theme.accentPurple, fontWeight: '600' }}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.schedule.summaryCycles}
              </ThemedText>
              <ThemedText
                type="smallBold"
                style={{ color: theme.accentPurple, fontSize: 16 }}
                numberOfLines={1}>
                ~{summary.estCycles}
              </ThemedText>
            </View>
          </View>

          {/* Profiles Section */}
          <View style={[styles.card, cardStyle]}>
            <View style={styles.cardHeader}>
              <View style={[styles.sectionTitleRow, { flex: 1, minWidth: 0 }]}>
                <View style={[styles.sectionIcon, { backgroundColor: theme.primarySoft }]}>
                  <SymbolView
                    name={{ ios: 'person.2.fill', android: 'group', web: 'group' }}
                    size={15}
                    tintColor={theme.primary}
                  />
                </View>
                <ThemedText
                  type="smallBold"
                  style={styles.sectionTitleText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}>
                  {t.schedule.profilesTitle}
                </ThemedText>
              </View>
              <Pressable onPress={handleCreateNewProfile} style={styles.addProfileBtn}>
                <ThemedText
                  style={[styles.linkAction, { color: theme.primary }]}
                  numberOfLines={1}>
                  {t.schedule.addProfile}
                </ThemedText>
              </Pressable>
            </View>

            {/* Save / Unsaved Draft Status Banner */}
            <View
              style={[
                styles.statusRow,
                {
                  backgroundColor: isDirty ? theme.warningSoft : theme.successSoft,
                  borderColor: (isDirty ? theme.warning : theme.success) + '40',
                },
              ]}>
              <View style={styles.statusLeft}>
                <SymbolView
                  name={
                    isDirty
                      ? { ios: 'exclamationmark.circle.fill', android: 'edit', web: 'edit' }
                      : { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                  }
                  size={15}
                  tintColor={isDirty ? theme.warning : theme.success}
                />
                <View style={styles.statusTextWrap}>
                  <ThemedText
                    type="smallBold"
                    style={{ color: isDirty ? theme.warning : theme.success, fontSize: 12 }}>
                    {draftMode === 'new_unsaved'
                      ? t.schedule.unsavedNewBadge
                      : isDirty
                        ? t.schedule.unsavedChangesBadge
                        : t.schedule.savedBadge}
                  </ThemedText>
                  {draftMode === 'new_unsaved' && (
                    <ThemedText type="small" themeColor="textSecondary" style={{ fontSize: 11, lineHeight: 15 }}>
                      {t.schedule.unsavedDashboardHint}
                    </ThemedText>
                  )}
                </View>
              </View>
              {isDirty && (
                <Pressable
                  onPress={handleDiscardDraft}
                  style={[styles.discardBtn, { backgroundColor: theme.surface }]}>
                  <ThemedText style={{ color: theme.danger, fontSize: 11, fontWeight: '700' }}>
                    {t.schedule.discardDraft}
                  </ThemedText>
                </Pressable>
              )}
            </View>

            <View style={styles.chipsRow}>
              {profiles.map((p) => {
                const isSelected = draftMode === 'existing' && p.id === effectiveEditingId;
                const isDashboardActive = p.id === activeProfile.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => handleSelectProfileChip(p)}
                    style={[
                      styles.chip,
                      styles.chipFlexRow,
                      { backgroundColor: isSelected ? theme.primary : theme.surfaceElevated },
                    ]}>
                    {isDashboardActive && (
                      <View
                        style={[
                          styles.activeDot,
                          { backgroundColor: isSelected ? '#FFFFFF' : theme.success },
                        ]}
                      />
                    )}
                    <ThemedText
                      style={{ color: isSelected ? '#FFFFFF' : theme.text, fontWeight: '600' }}
                      numberOfLines={1}>
                      {p.name}
                    </ThemedText>
                  </Pressable>
                );
              })}

              {draftMode === 'new_unsaved' && (
                <View
                  style={[
                    styles.chip,
                    styles.draftChip,
                    {
                      backgroundColor: theme.warningSoft,
                      borderColor: theme.warning,
                    },
                  ]}>
                  <ThemedText style={{ color: theme.warning, fontWeight: '700' }} numberOfLines={1}>
                    + {name.trim() || t.schedule.newProfileDefault}
                  </ThemedText>
                </View>
              )}
            </View>

            <View style={styles.inputRow}>
              <TextInput
                value={name}
                onChangeText={(txt) => setDraftOverrides((prev) => ({ ...prev, name: txt }))}
                placeholder={t.schedule.profileName}
                placeholderTextColor={theme.textSecondary}
                style={[
                  styles.textInput,
                  {
                    color: theme.text,
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border,
                  },
                ]}
              />
              {draftMode === 'existing' && profiles.length > 1 && (
                <Pressable
                  style={[styles.deleteBtn, { backgroundColor: theme.dangerSoft }]}
                  onPress={() => {
                    const fallback = profiles.find((p) => p.id !== effectiveEditingId);
                    if (fallback) {
                      populateFormFromProfile(fallback);
                    }
                    void deleteProfile(effectiveEditingId);
                  }}>
                  <ThemedText
                    style={{ color: theme.danger, fontWeight: '700' }}
                    numberOfLines={1}>
                    {t.schedule.deleteProfile}
                  </ThemedText>
                </Pressable>
              )}
            </View>
          </View>

          {/* Time Range Picker */}
          <View style={[styles.card, cardStyle]}>
            <View style={styles.sectionTitleRow}>
              <View style={[styles.sectionIcon, { backgroundColor: theme.accentPurpleSoft }]}>
                <SymbolView
                  name={{ ios: 'clock.fill', android: 'schedule', web: 'schedule' }}
                  size={15}
                  tintColor={theme.accentPurple}
                />
              </View>
              <ThemedText
                type="smallBold"
                style={styles.sectionTitleText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}>
                {t.schedule.timeRangeTitle}
              </ThemedText>
            </View>

            <View style={styles.timeRow}>
              <Pressable
                onPress={() => setPickerTarget('start')}
                style={[
                  styles.timeBox,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {t.schedule.startTime}
                </ThemedText>
                <ThemedText type="subtitle" style={styles.timeText} numberOfLines={1}>
                  {formatMinuteOfDay(startMinute)}
                </ThemedText>
                {Platform.OS === 'web' && (
                  <View style={styles.stepperRow}>
                    <Pressable onPress={() => adjustTimeStep('start', -15)}>
                      <ThemedText type="smallBold">-15m</ThemedText>
                    </Pressable>
                    <Pressable onPress={() => adjustTimeStep('start', 15)}>
                      <ThemedText type="smallBold">+15m</ThemedText>
                    </Pressable>
                  </View>
                )}
              </Pressable>

              <Pressable
                onPress={() => setPickerTarget('end')}
                style={[
                  styles.timeBox,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                ]}>
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                  {t.schedule.endTime}
                </ThemedText>
                <ThemedText type="subtitle" style={styles.timeText} numberOfLines={1}>
                  {formatMinuteOfDay(endMinute)}
                </ThemedText>
                {Platform.OS === 'web' && (
                  <View style={styles.stepperRow}>
                    <Pressable onPress={() => adjustTimeStep('end', -15)}>
                      <ThemedText type="smallBold">-15m</ThemedText>
                    </Pressable>
                    <Pressable onPress={() => adjustTimeStep('end', 15)}>
                      <ThemedText type="smallBold">+15m</ThemedText>
                    </Pressable>
                  </View>
                )}
              </Pressable>
            </View>

            {isOvernight && (
              <ThemedText type="small" style={{ color: theme.primary, fontWeight: '600' }}>
                {t.schedule.overnightHint}
              </ThemedText>
            )}

            {pickerTarget && Platform.OS !== 'web' && (
              <View style={styles.pickerWrap}>
                <DateTimePicker
                  mode="time"
                  value={minuteToDate(pickerTarget === 'start' ? startMinute : endMinute)}
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={handleTimeChange}
                />
                {Platform.OS === 'ios' && (
                  <Pressable onPress={() => setPickerTarget(null)} style={styles.doneBtn}>
                    <ThemedText style={[styles.linkAction, { color: theme.primary }]}>
                      {t.schedule.done}
                    </ThemedText>
                  </Pressable>
                )}
              </View>
            )}
          </View>

          {/* Focus Interval, Rest Duration & Active Days */}
          <View style={[styles.card, cardStyle]}>
            <View style={styles.sectionTitleRow}>
              <View style={[styles.sectionIcon, { backgroundColor: theme.coralSoft }]}>
                <SymbolView
                  name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }}
                  size={15}
                  tintColor={theme.coral}
                />
              </View>
              <ThemedText
                type="smallBold"
                style={styles.sectionTitleText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}>
                {t.schedule.focusIntervalTitle}
              </ThemedText>
            </View>
            <View style={styles.presetsRow}>
              {FOCUS_PRESETS.map((mins) => {
                const selected = focusText === String(mins);
                return (
                  <Pressable
                    key={mins}
                    onPress={() => setDraftOverrides((prev) => ({ ...prev, focusText: String(mins) }))}
                    style={[
                      styles.chip,
                      { backgroundColor: selected ? theme.primary : theme.surfaceElevated },
                    ]}>
                    <ThemedText
                      style={{ color: selected ? '#FFFFFF' : theme.text, fontWeight: '600' }}
                      numberOfLines={1}>
                      {mins} {t.schedule.minutesUnit}
                    </ThemedText>
                  </Pressable>
                );
              })}
              <TextInput
                value={focusText}
                onChangeText={(txt) =>
                  setDraftOverrides((prev) => ({ ...prev, focusText: txt.replace(/[^0-9]/g, '') }))
                }
                keyboardType="number-pad"
                placeholder={t.schedule.customMinutes}
                placeholderTextColor={theme.textSecondary}
                style={[
                  styles.smallInput,
                  {
                    color: theme.text,
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border,
                  },
                ]}
              />
            </View>

            <ThemedText
              type="smallBold"
              style={{ marginTop: 6 }}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}>
              {t.schedule.restDurationTitle}
            </ThemedText>
            <View style={styles.presetsRow}>
              {REST_PRESETS.map((mins) => {
                const selected = restText === String(mins);
                return (
                  <Pressable
                    key={mins}
                    onPress={() => setDraftOverrides((prev) => ({ ...prev, restText: String(mins) }))}
                    style={[
                      styles.chip,
                      { backgroundColor: selected ? theme.success : theme.surfaceElevated },
                    ]}>
                    <ThemedText
                      style={{ color: selected ? '#FFFFFF' : theme.text, fontWeight: '600' }}
                      numberOfLines={1}>
                      {mins} {t.schedule.minutesUnit}
                    </ThemedText>
                  </Pressable>
                );
              })}
              <TextInput
                value={restText}
                onChangeText={(txt) =>
                  setDraftOverrides((prev) => ({ ...prev, restText: txt.replace(/[^0-9]/g, '') }))
                }
                keyboardType="number-pad"
                placeholder={t.schedule.customMinutes}
                placeholderTextColor={theme.textSecondary}
                style={[
                  styles.smallInput,
                  {
                    color: theme.text,
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border,
                  },
                ]}
              />
            </View>

            <ThemedText
              type="smallBold"
              style={{ marginTop: 6 }}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}>
              {t.schedule.activeDaysTitle}
            </ThemedText>
            <View style={styles.daysRow}>
              {t.schedule.daysShort.map((label, idx) => {
                const selected = activeDays.includes(idx);
                return (
                  <Pressable
                    key={idx}
                    onPress={() => toggleDay(idx)}
                    style={[
                      styles.dayBtn,
                      { backgroundColor: selected ? theme.primary : theme.surfaceElevated },
                    ]}>
                    <ThemedText
                      style={[
                        styles.dayBtnText,
                        { color: selected ? '#FFFFFF' : theme.text },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.68}>
                      {label}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <PermissionsCard variant="inline" />

          <View style={styles.saveActionsRow}>
            <Pressable
              style={({ pressed }) => [
                styles.saveBtn,
                cardStyle,
                { flex: 1 },
                pressed && styles.pressed,
              ]}
              onPress={() => void handleSave(false)}>
              <ThemedText
                style={[styles.saveBtnText, { color: theme.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.schedule.saveButton}
              </ThemedText>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.saveBtn,
                { backgroundColor: theme.primary, flex: 1 },
                pressed && styles.pressed,
              ]}
              onPress={() => void handleSave(true)}>
              <ThemedText
                style={styles.saveBtnText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.schedule.saveAndStartButton}
              </ThemedText>
            </Pressable>
          </View>

          {feedbackMsg && (
            <View style={[styles.toastBox, { backgroundColor: theme.successSoft }]}>
              <ThemedText style={{ color: theme.success, fontWeight: '700' }}>
                {feedbackMsg}
              </ThemedText>
            </View>
          )}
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
  summaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  summaryDivider: {
    width: 1,
    height: 28,
  },
  card: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitleText: {
    flex: 1,
  },
  addProfileBtn: {
    flexShrink: 0,
  },
  sectionIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  linkAction: {
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  chip: {
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  chipFlexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  draftChip: {
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  statusLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusTextWrap: {
    flex: 1,
    gap: 1,
  },
  discardBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    flexShrink: 0,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    fontSize: 15,
  },
  deleteBtn: {
    flexShrink: 0,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  timeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timeBox: {
    flex: 1,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 4,
    alignItems: 'center',
  },
  timeText: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 4,
  },
  pickerWrap: {
    alignItems: 'center',
    gap: 6,
  },
  doneBtn: {
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  smallInput: {
    minWidth: 88,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    fontSize: 14,
    textAlign: 'center',
  },
  daysRow: {
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'space-between',
  },
  dayBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  saveActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  saveBtn: {
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  toastBox: {
    padding: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
