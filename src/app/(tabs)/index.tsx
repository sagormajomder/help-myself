import { router, useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { type ComponentRef, useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  type LayoutChangeEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlarmModal } from '@/components/alarm-modal';
import { PermissionsCard } from '@/components/permissions-card';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { TimerRing } from '@/components/timer-ring';
import {
  BottomTabInset,
  getCardStyle,
  MaxContentWidth,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useAuthSync } from '@/context/auth-sync-context';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import { formatCompactDurationText } from '@/i18n/translations';
import { triggerTapHaptic } from '@/utils/haptics';
import {
  findSlotAtTime,
  formatClockTime,
  formatMinuteOfDay,
  getDurationProfileTargetFocusMinutes,
  isDurationProfile,
} from '@/utils/schedule-calculator';

const INDIVIDUAL_PRESETS = [5, 10, 15, 25, 30, 45, 60];
const INDIVIDUAL_CHIP_KEY = '__individual__';

export default function TodayScreen() {
  const safeInsets = useSafeAreaInsets();
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const cardStyle = getCardStyle(scheme);
  const { authState, syncStatus, needsReconnect } = useAuthSync();

  const {
    ready,
    nowMs,
    settings,
    t,
    timerMode,
    individualTimer,
    profiles,
    activeProfile,
    slots,
    windowStartAt,
    isActiveDay,
    phase,
    currentSlot,
    remainingMs,
    progress,
    todayFocusMinutes,
    completedCyclesToday,
    nextAlarmAt,
    activeAlarm,
    notificationsGranted,
    refreshPermissions,
    requestNotificationsWithSync,
    setTimerMode,
    setIndividualDuration,
    startIndividualTimer,
    setActiveProfileId,
    startFocus,
    stopFocus,
    pauseTimer,
    resumeTimer,
    startRestFromAck,
    startFocusFromAck,
    skipRest,
    snooze5Min,
    resetDay,
    dismissAlarmModal,
    testAlarm,
  } = useFocus();

  const [durationDraft, setDurationDraft] = useState<string | null>(null);
  const [showAllSlots, setShowAllSlots] = useState(false);
  const durationText = durationDraft ?? String(individualTimer.durationMinutes);

  const mainScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const profileScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipsViewportWidthRef = useRef(0);
  const chipsContentWidthRef = useRef(0);
  const chipLayoutsRef = useRef<Record<string, { x: number; width: number }>>({});

  useFocusEffect(
    useCallback(() => {
      if (!ready) return;
      void refreshPermissions();
      const frameId = requestAnimationFrame(() => {
        profileScrollRef.current?.scrollTo({ x: 0, animated: true });
      });
      return () => cancelAnimationFrame(frameId);
    }, [ready, refreshPermissions])
  );

  const recordChipLayout = (key: string, event: LayoutChangeEvent) => {
    const { x, width } = event.nativeEvent.layout;
    chipLayoutsRef.current[key] = { x, width };
  };

  const scrollToSelectedProfile = () => {
    triggerTapHaptic();
    mainScrollRef.current?.scrollTo({ y: 0, animated: true });

    const selectedKey = timerMode === 'individual' ? INDIVIDUAL_CHIP_KEY : activeProfile.id;
    const layout = chipLayoutsRef.current[selectedKey];
    if (!layout || !profileScrollRef.current) return;

    const viewportWidth = chipsViewportWidthRef.current;
    const contentWidth = chipsContentWidthRef.current;
    if (viewportWidth <= 0) {
      profileScrollRef.current.scrollTo({ x: Math.max(0, layout.x - 16), animated: true });
      return;
    }

    const idealX = layout.x - (viewportWidth - layout.width) / 2;
    const maxScrollX = Math.max(0, contentWidth - viewportWidth);
    const targetX = Math.max(0, Math.min(idealX, maxScrollX));
    profileScrollRef.current.scrollTo({ x: targetX, animated: true });
  };

  if (!ready) {
    return (
      <ThemedView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={theme.primary} />
      </ThemedView>
    );
  }

  const topPadding = Platform.OS === 'web' ? Spacing.six + 24 : safeInsets.top + Spacing.two;
  const bottomPadding = safeInsets.bottom + BottomTabInset + Spacing.four;

  const handleDurationTextChange = (text: string) => {
    const digitsOnly = text.replace(/[^0-9]/g, '');
    setDurationDraft(digitsOnly);
    const parsed = Number.parseInt(digitsOnly, 10);
    if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 720) {
      void setIndividualDuration(parsed);
    }
  };

  const promptAndStart = (onProceed: () => void) => {
    if (Platform.OS === 'web' || notificationsGranted) {
      onProceed();
      return;
    }
    Alert.alert(t.today.permissionPromptTitle, t.today.permissionPromptBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.today.permissionPromptContinue,
        onPress: onProceed,
      },
      {
        text: t.today.permissionPromptAllow,
        onPress: () => {
          void requestNotificationsWithSync(true).finally(onProceed);
        },
      },
    ]);
  };

  const handleStartIndividual = () => {
    const parsed = Number.parseInt(durationText, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 720) {
      Alert.alert(t.appName, t.today.individualTimer.invalidDuration);
      return;
    }
    triggerTapHaptic();
    promptAndStart(() => {
      setDurationDraft(null);
      void startIndividualTimer(parsed);
    });
  };

  const handleStartProfileFocus = () => {
    triggerTapHaptic();
    promptAndStart(() => {
      void startFocus();
    });
  };

  let phaseLabel = t.phases[phase];
  let subtitleLabel = '';

  if (timerMode === 'individual') {
    if (phase === 'completed_range') {
      phaseLabel = t.today.individualTimer.completedPhase;
      subtitleLabel = t.today.individualTimer.completedSubtitle;
    } else if (phase === 'inactive') {
      subtitleLabel = t.today.individualTimer.readySubtitle;
    } else if (nextAlarmAt) {
      subtitleLabel = `${t.today.nextAlarmAt}: ${formatClockTime(nextAlarmAt)}`;
    } else {
      subtitleLabel = t.phases[phase];
    }
  } else if (phase === 'inactive') {
    if (isDurationProfile(activeProfile)) {
      const targetStr = formatCompactDurationText(
        getDurationProfileTargetFocusMinutes(activeProfile),
        settings.language
      );
      subtitleLabel = t.today.durationReady.replace('{duration}', targetStr);
    } else if (!isActiveDay) {
      subtitleLabel = t.today.noActiveDay;
    } else if (findSlotAtTime(slots, nowMs, 0)) {
      subtitleLabel = t.today.readyInRange;
    } else if (windowStartAt) {
      subtitleLabel = `${t.today.startsAt}: ${formatClockTime(windowStartAt)}`;
    }
  } else if (phase === 'outside_range') {
    if (!isActiveDay) {
      subtitleLabel = t.today.noActiveDay;
    } else if (windowStartAt) {
      subtitleLabel = `${t.today.startsAt}: ${formatClockTime(windowStartAt)}`;
    }
  } else if (nextAlarmAt) {
    subtitleLabel = `${t.today.nextAlarmAt}: ${formatClockTime(nextAlarmAt)}`;
  } else {
    subtitleLabel = t.phases[phase];
  }

  const parsedIndividualMinutes = Number.parseInt(durationText, 10);
  const previewMinutes =
    Number.isFinite(parsedIndividualMinutes) && parsedIndividualMinutes >= 1
      ? parsedIndividualMinutes
      : individualTimer.durationMinutes;
  const previewStartAt =
    individualTimer.status === 'running' && individualTimer.startedAt
      ? individualTimer.startedAt
      : nowMs;
  const previewEndAt =
    individualTimer.status === 'running' && individualTimer.endAt
      ? individualTimer.endAt
      : individualTimer.status === 'paused'
        ? nowMs + remainingMs
        : nowMs + previewMinutes * 60_000;

  const isGoogle = authState.mode === 'google' && authState.user !== null;
  const hasAuthIssue = needsReconnect || syncStatus === 'error';
  const syncBadgeLabel = !isGoogle
    ? t.auth.guestBadge
    : hasAuthIssue
      ? t.auth.syncStatusError
      : syncStatus === 'offline'
        ? t.auth.syncStatusOffline.split('·')[0].trim()
        : syncStatus === 'syncing'
          ? t.auth.syncingBadge
          : t.auth.syncedBadge;
  const syncBadgeBg = !isGoogle
    ? theme.surfaceElevated
    : hasAuthIssue
      ? theme.dangerSoft
      : syncStatus === 'offline'
        ? theme.warningSoft
        : theme.successSoft;
  const syncBadgeTextColor = !isGoogle
    ? theme.textSecondary
    : hasAuthIssue
      ? theme.danger
      : syncStatus === 'offline'
        ? theme.warning
        : theme.success;

  return (
    <ThemedView style={styles.root}>
      <ScrollView
        ref={mainScrollRef}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPadding, paddingBottom: bottomPadding },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.inner}>
          {/* Header & Sync/Settings */}
          <View style={styles.headerBlock}>
            <View style={styles.headerRow}>
              <ThemedText
                type="subtitle"
                style={styles.appTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}>
                {t.appName}
              </ThemedText>
              <View style={styles.headerActions}>
                <Pressable
                  onPress={() => router.navigate('/settings')}
                  style={({ pressed }) => [
                    styles.syncPill,
                    { backgroundColor: syncBadgeBg, borderColor: theme.border },
                    pressed && styles.pressed,
                  ]}>
                  <SymbolView
                    name={
                      isGoogle
                        ? { ios: 'icloud.fill', android: 'cloud_done', web: 'cloud_done' }
                        : { ios: 'person.fill', android: 'person', web: 'person' }
                    }
                    size={13}
                    tintColor={syncBadgeTextColor}
                  />
                  <ThemedText
                    style={[styles.syncPillText, { color: syncBadgeTextColor }]}
                    numberOfLines={1}>
                    {syncBadgeLabel}
                  </ThemedText>
                </Pressable>
              </View>
            </View>
            <ThemedText
              type="small"
              themeColor="textSecondary"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}>
              {timerMode === 'individual'
                ? t.today.individualTimer.headerSubtitle
                : isDurationProfile(activeProfile)
                  ? `${t.today.durationHeader}: ${formatCompactDurationText(getDurationProfileTargetFocusMinutes(activeProfile), settings.language)} · ${t.today.durationAnytime}`
                  : `${t.today.timeRange}: ${formatMinuteOfDay(activeProfile.startMinuteOfDay)} – ${formatMinuteOfDay(activeProfile.endMinuteOfDay)}`}
            </ThemedText>
          </View>

          {/* Mode & Profile Switcher */}
          <ScrollView
            ref={profileScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            onLayout={(e) => {
              chipsViewportWidthRef.current = e.nativeEvent.layout.width;
            }}
            onContentSizeChange={(w) => {
              chipsContentWidthRef.current = w;
            }}
            contentContainerStyle={styles.profileChipsRow}>
            <Pressable
              onLayout={(e) => recordChipLayout(INDIVIDUAL_CHIP_KEY, e)}
              onPress={() => {
                triggerTapHaptic();
                void setTimerMode('individual');
              }}
              style={[
                styles.profileChip,
                {
                  backgroundColor:
                    timerMode === 'individual' ? theme.primary : theme.surface,
                  borderColor:
                    timerMode === 'individual' ? theme.primary : theme.border,
                },
              ]}>
              <SymbolView
                name={{ ios: 'timer', android: 'timer', web: 'timer' }}
                size={14}
                tintColor={timerMode === 'individual' ? '#FFFFFF' : theme.primary}
              />
              <ThemedText
                style={[
                  styles.profileChipText,
                  { color: timerMode === 'individual' ? '#FFFFFF' : theme.text },
                ]}
                numberOfLines={1}>
                {t.today.individualTimer.chipLabel}
              </ThemedText>
            </Pressable>

            {profiles.map((profile) => {
              const selected = timerMode === 'profile' && profile.id === activeProfile.id;
              return (
                <Pressable
                  key={profile.id}
                  onLayout={(e) => recordChipLayout(profile.id, e)}
                  onPress={() => {
                    triggerTapHaptic();
                    void setActiveProfileId(profile.id);
                  }}
                  style={[
                    styles.profileChip,
                    {
                      backgroundColor: selected ? theme.primary : theme.surface,
                      borderColor: selected ? theme.primary : theme.border,
                    },
                  ]}>
                  <ThemedText
                    style={[
                      styles.profileChipText,
                      { color: selected ? '#FFFFFF' : theme.text },
                    ]}
                    numberOfLines={1}>
                    {isDurationProfile(profile)
                      ? `${profile.name} · ${formatCompactDurationText(getDurationProfileTargetFocusMinutes(profile), settings.language)} · ${profile.focusMinutes}/${profile.restMinutes}m`
                      : `${profile.name} · ${profile.focusMinutes}/${profile.restMinutes}m`}
                  </ThemedText>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Timer Ring */}
          <TimerRing
            remainingMs={remainingMs}
            progress={progress}
            phase={phase}
            phaseLabel={phaseLabel}
            subtitleLabel={subtitleLabel}
            selectedProfileLabel={
              timerMode === 'individual' ? t.today.individualTimer.chipLabel : activeProfile.name
            }
            isIndividualMode={timerMode === 'individual'}
            onPressProfile={scrollToSelectedProfile}
          />

          {/* Bento Summary Stat Cards */}
          <View style={styles.statsRow}>
            <View style={[styles.statCard, cardStyle]}>
              <View style={[styles.statIconWrap, { backgroundColor: theme.primarySoft }]}>
                <SymbolView
                  name={{ ios: 'clock.fill', android: 'schedule', web: 'schedule' }}
                  size={16}
                  tintColor={theme.primary}
                />
              </View>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.today.todayTotalFocus}
              </ThemedText>
              <ThemedText
                type="subtitle"
                style={[styles.statValue, { color: theme.primary }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}>
                {formatCompactDurationText(todayFocusMinutes, settings.language)}
              </ThemedText>
            </View>

            <View style={[styles.statCard, cardStyle]}>
              <View style={[styles.statIconWrap, { backgroundColor: theme.coralSoft }]}>
                <SymbolView
                  name={{
                    ios: 'flame.fill',
                    android: 'local_fire_department',
                    web: 'local_fire_department',
                  }}
                  size={16}
                  tintColor={theme.coral}
                />
              </View>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.today.cyclesCompleted}
              </ThemedText>
              <ThemedText
                type="subtitle"
                style={[styles.statValue, { color: theme.coral }]}
                numberOfLines={1}>
                {completedCyclesToday}
              </ThemedText>
            </View>
          </View>

          {/* Individual Timer Duration Setup */}
          {timerMode === 'individual' &&
            (phase === 'inactive' || phase === 'completed_range') && (
              <View style={[styles.quickCard, cardStyle]}>
                <ThemedText
                  type="smallBold"
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}>
                  {t.today.individualTimer.durationTitle}
                </ThemedText>
                <View style={styles.presetsRow}>
                  {INDIVIDUAL_PRESETS.map((mins) => {
                    const selected = durationText === String(mins);
                    return (
                      <Pressable
                        key={mins}
                        onPress={() => {
                          setDurationDraft(null);
                          void setIndividualDuration(mins);
                        }}
                        style={[
                          styles.presetChip,
                          {
                            backgroundColor: selected ? theme.primary : theme.surfaceElevated,
                          },
                        ]}>
                        <ThemedText
                          style={[
                            styles.presetChipText,
                            { color: selected ? '#FFFFFF' : theme.text },
                          ]}
                          numberOfLines={1}>
                          {mins} {t.schedule.minutesUnit}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                  <TextInput
                    value={durationText}
                    onChangeText={handleDurationTextChange}
                    keyboardType="number-pad"
                    maxLength={3}
                    placeholder={t.schedule.customMinutes}
                    placeholderTextColor={theme.textSecondary}
                    style={[
                      styles.durationInput,
                      {
                        color: theme.text,
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.border,
                      },
                    ]}
                  />
                </View>
                <ThemedText type="small" themeColor="textSecondary">
                  {t.today.individualTimer.noRestHint}
                </ThemedText>
              </View>
            )}

          {/* Inline Permission Warning right above Primary Controls */}
          <PermissionsCard variant="inline" />

          {/* Primary Controls */}
          {timerMode === 'individual' ? (
            <View style={styles.controlsWrap}>
              {(phase === 'inactive' || phase === 'completed_range') && (
                <>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: theme.primary },
                      pressed && styles.pressed,
                    ]}
                    onPress={handleStartIndividual}>
                    <SymbolView
                      name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                      size={18}
                      tintColor="#FFFFFF"
                    />
                    <ThemedText
                      style={styles.primaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}>
                      {t.today.individualTimer.startButton}
                    </ThemedText>
                  </Pressable>
                  <View style={styles.controlRow}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.secondaryBtn,
                        cardStyle,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => void testAlarm()}>
                      <ThemedText
                        style={styles.secondaryBtnText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}>
                        {t.today.actions.testAlarm}
                      </ThemedText>
                    </Pressable>
                    {(todayFocusMinutes > 0 || completedCyclesToday > 0) && (
                      <Pressable
                        style={({ pressed }) => [
                          styles.secondaryBtn,
                          cardStyle,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => {
                          triggerTapHaptic();
                          void resetDay();
                        }}>
                        <ThemedText
                          style={styles.secondaryBtnText}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.78}>
                          {t.today.actions.resetDay}
                        </ThemedText>
                      </Pressable>
                    )}
                  </View>
                </>
              )}

              {phase === 'focusing' && (
                <View style={styles.controlRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: theme.warning },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerTapHaptic();
                      void pauseTimer();
                    }}>
                    <SymbolView
                      name={{ ios: 'pause.fill', android: 'pause', web: 'pause' }}
                      size={17}
                      tintColor="#FFFFFF"
                    />
                    <ThemedText
                      style={styles.primaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}>
                      {t.today.actions.pause}
                    </ThemedText>
                  </Pressable>
                </View>
              )}

              {phase === 'paused' && (
                <View style={styles.controlRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: theme.primary },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerTapHaptic();
                      void resumeTimer();
                    }}>
                    <SymbolView
                      name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                      size={17}
                      tintColor="#FFFFFF"
                    />
                    <ThemedText
                      style={styles.primaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}>
                      {t.today.actions.resume}
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      { backgroundColor: theme.dangerSoft },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerTapHaptic();
                      void stopFocus();
                    }}>
                    <ThemedText
                      style={[styles.secondaryBtnText, { color: theme.danger }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}>
                      {t.today.individualTimer.stopButton}
                    </ThemedText>
                  </Pressable>
                </View>
              )}

              {(phase === 'focusing' || phase === 'paused') && (
                <View style={styles.controlRow}>
                  {phase !== 'paused' && (
                    <Pressable
                      style={({ pressed }) => [
                        styles.secondaryBtn,
                        { backgroundColor: theme.dangerSoft },
                        pressed && styles.pressed,
                      ]}
                      onPress={() => {
                        triggerTapHaptic();
                        void stopFocus();
                      }}>
                      <ThemedText
                        style={[styles.secondaryBtnText, { color: theme.danger }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}>
                        {t.today.individualTimer.stopButton}
                      </ThemedText>
                    </Pressable>
                  )}
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      cardStyle,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => void testAlarm()}>
                    <ThemedText
                      style={styles.secondaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}>
                      {t.today.actions.testAlarm}
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      phase !== 'paused' ? styles.compactBtn : styles.secondaryBtn,
                      cardStyle,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerTapHaptic();
                      void resetDay();
                    }}>
                    <ThemedText
                      style={styles.secondaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}>
                      {t.today.actions.resetDay}
                    </ThemedText>
                  </Pressable>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.controlsWrap}>
              {(phase === 'inactive' || (phase === 'completed_range' && isDurationProfile(activeProfile))) && (
                <>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: theme.primary },
                      pressed && styles.pressed,
                    ]}
                    onPress={handleStartProfileFocus}>
                    <SymbolView
                      name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                      size={18}
                      tintColor="#FFFFFF"
                    />
                    <ThemedText
                      style={styles.primaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}>
                      {t.today.actions.startFocus}
                    </ThemedText>
                  </Pressable>
                  {phase === 'inactive' && (
                    <View style={styles.controlRow}>
                      <Pressable
                        style={({ pressed }) => [
                          styles.secondaryBtn,
                          cardStyle,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => router.push('/schedule')}>
                        <ThemedText
                          style={[styles.secondaryBtnText, { color: theme.primary }]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.78}>
                          {t.today.actions.createCustom}
                        </ThemedText>
                      </Pressable>
                      <Pressable
                        style={({ pressed }) => [
                          styles.secondaryBtn,
                          cardStyle,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => void testAlarm()}>
                        <ThemedText
                          style={styles.secondaryBtnText}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.78}>
                          {t.today.actions.testAlarm}
                        </ThemedText>
                      </Pressable>
                      {(todayFocusMinutes > 0 || completedCyclesToday > 0) && (
                        <Pressable
                          style={({ pressed }) => [
                            styles.compactBtn,
                            cardStyle,
                            pressed && styles.pressed,
                          ]}
                          onPress={() => {
                            triggerTapHaptic();
                            void resetDay();
                          }}>
                          <ThemedText
                            style={styles.secondaryBtnText}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.78}>
                            {t.today.actions.resetDay}
                          </ThemedText>
                        </Pressable>
                      )}
                    </View>
                  )}
                </>
              )}

              {phase === 'outside_range' && (
                <View style={styles.controlRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      { backgroundColor: theme.dangerSoft },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerTapHaptic();
                      void stopFocus();
                    }}>
                    <ThemedText
                      style={[styles.secondaryBtnText, { color: theme.danger }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}>
                      {t.today.actions.stopFocus}
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      cardStyle,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => void testAlarm()}>
                    <ThemedText
                      style={styles.secondaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}>
                      {t.today.actions.testAlarm}
                    </ThemedText>
                  </Pressable>
                </View>
              )}

              {(phase === 'focusing' || phase === 'resting') && (
                <View style={styles.controlRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: theme.warning },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerTapHaptic();
                      void pauseTimer();
                    }}>
                    <SymbolView
                      name={{ ios: 'pause.fill', android: 'pause', web: 'pause' }}
                      size={17}
                      tintColor="#FFFFFF"
                    />
                    <ThemedText
                      style={styles.primaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}>
                      {t.today.actions.pause}
                    </ThemedText>
                  </Pressable>
                  {phase === 'resting' && (
                    <Pressable
                      style={({ pressed }) => [
                        styles.secondaryBtn,
                        cardStyle,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => {
                        triggerTapHaptic();
                        void skipRest();
                      }}>
                      <ThemedText
                        style={styles.secondaryBtnText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}>
                        {t.today.actions.skipRest}
                      </ThemedText>
                    </Pressable>
                  )}
                </View>
              )}

              {phase === 'paused' && (
                <View style={styles.controlRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      { backgroundColor: theme.primary },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerTapHaptic();
                      void resumeTimer();
                    }}>
                    <SymbolView
                      name={{ ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' }}
                      size={17}
                      tintColor="#FFFFFF"
                    />
                    <ThemedText
                      style={styles.primaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}>
                      {t.today.actions.resume}
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      { backgroundColor: theme.dangerSoft },
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerTapHaptic();
                      void stopFocus();
                    }}>
                    <ThemedText
                      style={[styles.secondaryBtnText, { color: theme.danger }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}>
                      {t.today.actions.stopFocus}
                    </ThemedText>
                  </Pressable>
                </View>
              )}

              {phase === 'awaiting_rest_ack' && (
                <View style={styles.controlColumn}>
                  {activeProfile.restMinutes > 0 ? (
                    <Pressable
                      style={({ pressed }) => [
                        styles.primaryBtn,
                        { backgroundColor: theme.success },
                        pressed && styles.pressed,
                      ]}
                      onPress={() => {
                        triggerTapHaptic();
                        void startRestFromAck();
                      }}>
                      <ThemedText
                        style={styles.primaryBtnText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.82}>
                        {t.today.actions.startRest}
                      </ThemedText>
                    </Pressable>
                  ) : (
                    <Pressable
                      style={({ pressed }) => [
                        styles.primaryBtn,
                        { backgroundColor: theme.primary },
                        pressed && styles.pressed,
                      ]}
                      onPress={() => {
                        triggerTapHaptic();
                        void startFocusFromAck();
                      }}>
                      <ThemedText
                        style={styles.primaryBtnText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.82}>
                        {t.today.actions.startFocus}
                      </ThemedText>
                    </Pressable>
                  )}
                  <View style={styles.controlRow}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.secondaryBtn,
                        cardStyle,
                        pressed && styles.pressed,
                      ]}
                      onPress={() => {
                        triggerTapHaptic();
                        void snooze5Min();
                      }}>
                      <ThemedText
                        style={styles.secondaryBtnText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}>
                        {t.today.actions.snooze5}
                      </ThemedText>
                    </Pressable>
                    {activeProfile.restMinutes > 0 && (
                      <Pressable
                        style={({ pressed }) => [
                          styles.secondaryBtn,
                          cardStyle,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => {
                          triggerTapHaptic();
                          void skipRest();
                        }}>
                        <ThemedText
                          style={styles.secondaryBtnText}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.78}>
                          {t.today.actions.skipRest}
                        </ThemedText>
                      </Pressable>
                    )}
                  </View>
                </View>
              )}

              {phase === 'awaiting_focus_ack' && (
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: theme.primary },
                    pressed && styles.pressed,
                  ]}
                  onPress={() => {
                    triggerTapHaptic();
                    void startFocusFromAck();
                  }}>
                  <ThemedText
                    style={styles.primaryBtnText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}>
                    {t.today.actions.startFocus}
                  </ThemedText>
                </Pressable>
              )}

              {phase !== 'inactive' && phase !== 'outside_range' && (
                <View style={styles.controlRow}>
                  {phase !== 'paused' && phase !== 'completed_range' && (
                    <Pressable
                      style={({ pressed }) => [
                        styles.secondaryBtn,
                        { backgroundColor: theme.dangerSoft },
                        pressed && styles.pressed,
                      ]}
                      onPress={() => {
                        triggerTapHaptic();
                        void stopFocus();
                      }}>
                      <ThemedText
                        style={[styles.secondaryBtnText, { color: theme.danger }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}>
                        {t.today.actions.stopFocus}
                      </ThemedText>
                    </Pressable>
                  )}
                  <Pressable
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      cardStyle,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => void testAlarm()}>
                    <ThemedText
                      style={styles.secondaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}>
                      {t.today.actions.testAlarm}
                    </ThemedText>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [
                      phase !== 'paused' && phase !== 'completed_range'
                        ? styles.compactBtn
                        : styles.secondaryBtn,
                      cardStyle,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => {
                      triggerTapHaptic();
                      void resetDay();
                    }}>
                    <ThemedText
                      style={styles.secondaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}>
                      {t.today.actions.resetDay}
                    </ThemedText>
                  </Pressable>
                </View>
              )}
            </View>
          )}

          {/* Today's Timeline / Individual Session Preview */}
          {timerMode === 'individual' ? (
            <View style={styles.timelineSection}>
              <ThemedText type="smallBold">{t.today.individualTimer.sessionTitle}</ThemedText>
              <View
                style={[
                  styles.slotRow,
                  cardStyle,
                  {
                    backgroundColor:
                      phase === 'focusing' || phase === 'paused'
                        ? theme.primarySoft
                        : theme.surface,
                    borderColor:
                      phase === 'focusing' || phase === 'paused' ? theme.primary : theme.border,
                    borderWidth: phase === 'focusing' || phase === 'paused' ? 2 : 1,
                  },
                ]}>
                <View style={[styles.slotDot, { backgroundColor: theme.primary }]} />
                <View style={styles.slotInfo}>
                  <ThemedText
                    type="smallBold"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}>
                    {t.today.focusLabel} ({previewMinutes} {t.schedule.minutesUnit})
                  </ThemedText>
                  <ThemedText
                    type="small"
                    themeColor="textSecondary"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}>
                    {formatClockTime(previewStartAt)} – {formatClockTime(previewEndAt)}
                  </ThemedText>
                </View>
                <View style={[styles.slotDurationBadge, { backgroundColor: theme.primarySoft }]}>
                  <ThemedText
                    style={[styles.slotDurationText, { color: theme.primary }]}
                    numberOfLines={1}>
                    {formatCompactDurationText(previewMinutes, settings.language)}
                  </ThemedText>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.timelineSection}>
              <ThemedText type="smallBold">{t.today.timelineTitle}</ThemedText>
              <View style={styles.timelineList}>
                {(showAllSlots ? slots : slots.slice(0, 24)).map((slot) => {
                  const isCurrent =
                    currentSlot?.index === slot.index &&
                    phase !== 'outside_range' &&
                    phase !== 'inactive' &&
                    phase !== 'completed_range';
                  const isDone =
                    phase === 'completed_range' ||
                    (currentSlot !== null &&
                      phase !== 'inactive' &&
                      phase !== 'outside_range' &&
                      slot.index < currentSlot.index);
                  const isFocus = slot.type === 'focus';
                  const accent = isFocus ? theme.primary : theme.success;
                  const softBg = isFocus ? theme.primarySoft : theme.successSoft;
                  return (
                    <View
                      key={slot.index}
                      style={[
                        styles.slotRow,
                        cardStyle,
                        {
                          backgroundColor: isCurrent ? softBg : theme.surface,
                          borderColor: isCurrent ? accent : theme.border,
                          borderWidth: isCurrent ? 2 : 1,
                          opacity: isDone ? 0.65 : 1,
                        },
                      ]}>
                      {isDone ? (
                        <SymbolView
                          name={{
                            ios: 'checkmark.circle.fill',
                            android: 'check_circle',
                            web: 'check_circle',
                          }}
                          size={16}
                          tintColor={accent}
                        />
                      ) : (
                        <View style={[styles.slotDot, { backgroundColor: accent }]} />
                      )}
                      <View style={styles.slotInfo}>
                        <ThemedText
                          type="smallBold"
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.85}>
                          {isFocus ? t.today.focusLabel : t.today.restLabel} ({slot.durationMinutes}{' '}
                          {t.schedule.minutesUnit})
                        </ThemedText>
                        <ThemedText
                          type="small"
                          themeColor="textSecondary"
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.85}>
                          {formatClockTime(slot.startAt)} – {formatClockTime(slot.endAt)}
                        </ThemedText>
                      </View>
                      {isFocus && (
                        <View
                          style={[
                            styles.slotDurationBadge,
                            { backgroundColor: isCurrent ? theme.surface : theme.surfaceElevated },
                          ]}>
                          <ThemedText
                            style={[styles.slotDurationText, { color: theme.textSecondary }]}
                            numberOfLines={1}>
                            {formatCompactDurationText(
                              slot.cumulativeFocusMinutes,
                              settings.language
                            )}
                          </ThemedText>
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
              {slots.length > 24 && (
                <Pressable
                  onPress={() => setShowAllSlots((prev) => !prev)}
                  style={({ pressed }) => [
                    styles.showAllBtn,
                    cardStyle,
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText style={[styles.secondaryBtnText, { color: theme.primary }]}>
                    {showAllSlots
                      ? t.today.showFewerSlots
                      : t.today.showAllSlots.replace('{count}', String(slots.length))}
                  </ThemedText>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <AlarmModal
        alarm={activeAlarm}
        language={settings.language}
        autoContinue={settings.autoContinue}
        t={t}
        onStartRest={() => void startRestFromAck()}
        onStartFocus={() => void startFocusFromAck()}
        onSkipRest={() => void skipRest()}
        onSnooze5={() => void snooze5Min()}
        onDismiss={dismissAlarmModal}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 16,
  },
  headerBlock: {
    gap: 3,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  appTitle: {
    flex: 1,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: '800',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 8,
  },
  syncPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  syncPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  profileChipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  profileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  profileChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  quickCard: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  presetChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  durationInput: {
    minWidth: 96,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    fontSize: 14,
    textAlign: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: Radius.lg,
    padding: 16,
    gap: 6,
  },
  statIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statValue: {
    fontSize: 21,
    lineHeight: 30,
    fontWeight: '800',
  },
  controlsWrap: {
    gap: 10,
  },
  controlColumn: {
    gap: 10,
  },
  controlRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactBtn: {
    flexShrink: 0,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  timelineSection: {
    gap: 10,
    marginTop: 4,
  },
  timelineList: {
    gap: 8,
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 13,
    borderRadius: Radius.md,
    gap: 10,
  },
  slotDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },
  slotInfo: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  slotDurationBadge: {
    flexShrink: 0,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  slotDurationText: {
    fontSize: 12,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
  showAllBtn: {
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
