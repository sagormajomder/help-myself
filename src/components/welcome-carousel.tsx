import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { getCardStyle, Radius, Spacing } from '@/constants/theme';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import { playAlarmFeedback, stopAlarmSound } from '@/services/sound-service';
import { speakAnnouncement, stopSpeech } from '@/services/speech-service';
import { DEFAULT_PROFILES } from '@/services/storage-service';
import { triggerSelectionHaptic } from '@/utils/haptics';
import { formatMinuteOfDay } from '@/utils/schedule-calculator';

import { ThemedText } from './themed-text';

export type StarterRhythmId = 'pomodoro' | 'deep-study' | 'office-focus';

export interface StarterRhythmOption {
  id: StarterRhythmId;
  focusMinutes: number;
  restMinutes: number;
  startMinuteOfDay: number;
  endMinuteOfDay: number;
  accentKey: 'coral' | 'accentPurple' | 'primary';
}

function buildStarterOption(
  id: StarterRhythmId,
  accentKey: 'coral' | 'accentPurple' | 'primary',
  fallbackFocus: number,
  fallbackRest: number,
  fallbackStart: number,
  fallbackEnd: number
): StarterRhythmOption {
  const match = DEFAULT_PROFILES.find((p) => p.id === id);
  return {
    id,
    focusMinutes: match?.focusMinutes ?? fallbackFocus,
    restMinutes: match?.restMinutes ?? fallbackRest,
    startMinuteOfDay: match?.startMinuteOfDay ?? fallbackStart,
    endMinuteOfDay: match?.endMinuteOfDay ?? fallbackEnd,
    accentKey,
  };
}

export const STARTER_RHYTHMS: StarterRhythmOption[] = [
  buildStarterOption('pomodoro', 'coral', 25, 5, 9 * 60, 21 * 60),
  buildStarterOption('deep-study', 'accentPurple', 45, 10, 9 * 60, 23 * 60),
  buildStarterOption('office-focus', 'primary', 60, 5, 10 * 60, 17 * 60),
];

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const MINI_RING_SIZE = 54;
const MINI_STROKE = 6;
const MINI_CENTER = MINI_RING_SIZE / 2;
const MINI_RADIUS = (MINI_RING_SIZE - MINI_STROKE) / 2;
const MINI_CIRCUMFERENCE = 2 * Math.PI * MINI_RADIUS;
const TOTAL_SLIDES = 5;
const ALARMS_SLIDE_INDEX = 2;

interface WelcomeCarouselProps {
  selectedRhythm: StarterRhythmId;
  onSelectRhythm: (id: StarterRhythmId) => void;
  mode?: 'onboarding' | 'guide';
}

export function WelcomeCarousel({
  selectedRhythm,
  onSelectRhythm,
  mode = 'onboarding',
}: WelcomeCarouselProps) {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const cardStyle = getCardStyle(scheme);
  const {
    settings,
    t,
    updateSettings,
    notificationsGranted,
    exactAlarmGranted,
    requestNotificationsWithSync,
    requestExactAlarmWithSync,
  } = useFocus();

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const [activeSlide, setActiveSlide] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [selectedSyncFeature, setSelectedSyncFeature] = useState<'sync' | 'backup' | 'guest'>('sync');
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasAutoPromptedNotifRef = useRef(false);

  const activeRhythmOption =
    STARTER_RHYTHMS.find((r) => r.id === selectedRhythm) ?? STARTER_RHYTHMS[2];

  const focusRatio =
    activeRhythmOption.focusMinutes /
    Math.max(1, activeRhythmOption.focusMinutes + activeRhythmOption.restMinutes);
  const ringProgress = useSharedValue(focusRatio);
  const wavePulse = useSharedValue(1);

  useEffect(() => {
    ringProgress.value = withTiming(focusRatio, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [focusRatio, ringProgress]);

  useEffect(() => {
    if (previewPlaying) {
      wavePulse.value = withRepeat(
        withSequence(
          withTiming(1.16, { duration: 360, easing: Easing.inOut(Easing.ease) }),
          withTiming(0.95, { duration: 360, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    } else {
      wavePulse.value = withTiming(1, { duration: 200 });
    }
  }, [previewPlaying, wavePulse]);

  // Contextual lazy permission request ONLY when the user opens the Alarms slide
  useEffect(() => {
    if (
      activeSlide === ALARMS_SLIDE_INDEX &&
      Platform.OS !== 'web' &&
      !notificationsGranted &&
      !hasAutoPromptedNotifRef.current
    ) {
      hasAutoPromptedNotifRef.current = true;
      void requestNotificationsWithSync(false);
    }
  }, [activeSlide, notificationsGranted, requestNotificationsWithSync]);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
      }
      stopAlarmSound();
      void stopSpeech();
    };
  }, []);

  const animatedRingProps = useAnimatedProps(() => ({
    strokeDashoffset: MINI_CIRCUMFERENCE * (1 - ringProgress.value),
  }));

  const animatedWaveStyle = useAnimatedStyle(() => ({
    transform: [{ scale: wavePulse.value }],
  }));

  const goToSlide = (index: number) => {
    triggerSelectionHaptic();
    setActiveSlide(index);
    if (pageWidth > 0) {
      scrollRef.current?.scrollTo({ x: index * pageWidth, animated: true });
    }
  };

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (pageWidth <= 0) return;
    const nextIdx = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
    const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, nextIdx));
    if (clamped !== activeSlide) {
      setActiveSlide(clamped);
      triggerSelectionHaptic();
    }
  };

  const handlePreviewAlarm = async () => {
    triggerSelectionHaptic();
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    if (previewPlaying) {
      stopAlarmSound();
      await stopSpeech();
      setPreviewPlaying(false);
      return;
    }

    setPreviewPlaying(true);
    await playAlarmFeedback('focus_complete', {
      soundEnabled: settings.soundEnabled,
      vibrationEnabled: settings.vibrationEnabled,
    });
    if (settings.voiceEnabled) {
      const sampleText =
        settings.language === 'bn'
          ? t.auth.previewVoiceSampleBn
          : t.auth.previewVoiceSampleEn;
      await speakAnnouncement(sampleText, settings.language, t.auth.previewVoiceSampleEn);
    }
    previewTimerRef.current = setTimeout(() => {
      setPreviewPlaying(false);
      previewTimerRef.current = null;
    }, 3200);
  };

  const handleExactAlarmFromSlide = async () => {
    triggerSelectionHaptic();
    const res = await requestExactAlarmWithSync();
    if (!res.granted && (res.reason === 'not_declared' || res.reason === 'error')) {
      const message =
        res.reason === 'not_declared'
          ? t.schedule.exactAlarmRebuildBody
          : t.schedule.exactAlarmMissing;
      Alert.alert(t.schedule.permissionsTitle, message, [
        { text: t.schedule.openSettings, onPress: () => void Linking.openSettings() },
        { text: t.today.alarmModal.dismiss },
      ]);
    }
  };

  const cycleTotalMinutes = activeRhythmOption.focusMinutes + activeRhythmOption.restMinutes;
  const windowMinutes =
    activeRhythmOption.endMinuteOfDay > activeRhythmOption.startMinuteOfDay
      ? activeRhythmOption.endMinuteOfDay - activeRhythmOption.startMinuteOfDay
      : 1440 - activeRhythmOption.startMinuteOfDay + activeRhythmOption.endMinuteOfDay;
  const estimatedCycles = Math.max(
    1,
    Math.floor((windowMinutes + activeRhythmOption.restMinutes) / Math.max(1, cycleTotalMinutes))
  );
  const windowLabel = `${formatMinuteOfDay(activeRhythmOption.startMinuteOfDay)} – ${formatMinuteOfDay(activeRhythmOption.endMinuteOfDay)}`;
  const summaryText = `${t.auth.rhythmSummary
    .replace('{focus}', String(activeRhythmOption.focusMinutes))
    .replace('{rest}', String(activeRhythmOption.restMinutes))
    .replace('{cycles}', String(estimatedCycles))} · ${windowLabel}`;

  const rhythmLabels: Record<StarterRhythmId, string> = {
    pomodoro: t.auth.rhythmPomodoro,
    'deep-study': t.auth.rhythmStudy,
    'office-focus': t.auth.rhythmOffice,
  };

  const rhythmAccent = theme[activeRhythmOption.accentKey];
  const stepTitles = [
    t.auth.stepFocus,
    t.auth.stepSchedule,
    t.auth.stepAlarms,
    t.auth.stepStats,
    t.auth.stepSync,
  ];

  const syncFeatureOptions: {
    id: 'sync' | 'backup' | 'guest';
    icon: React.ComponentProps<typeof SymbolView>['name'];
    title: string;
    desc: string;
    tint: string;
    softBg: string;
  }[] = [
    {
      id: 'sync',
      icon: { ios: 'icloud.fill', android: 'cloud_done', web: 'cloud_done' },
      title: t.auth.featureSyncTitle,
      desc: t.auth.featureSyncDesc,
      tint: theme.primary,
      softBg: theme.primarySoft,
    },
    {
      id: 'backup',
      icon: { ios: 'arrow.up.doc.fill', android: 'file_present', web: 'description' },
      title: t.auth.featureBackupTitle,
      desc: t.auth.featureBackupDesc,
      tint: theme.success,
      softBg: theme.successSoft,
    },
    {
      id: 'guest',
      icon: { ios: 'person.fill', android: 'person', web: 'person' },
      title: t.auth.featureOfflineTitle,
      desc: t.auth.featureOfflineDesc,
      tint: theme.accentPurple,
      softBg: theme.accentPurpleSoft,
    },
  ];

  const activeSyncItem =
    syncFeatureOptions.find((item) => item.id === selectedSyncFeature) ?? syncFeatureOptions[0];

  const slideMeta = [
    {
      badge: t.auth.slideBadge1,
      title: t.auth.slideTitle1,
      desc: t.auth.slideDesc1,
      tint: theme.primary,
      soft: theme.primarySoft,
    },
    {
      badge: t.auth.slideBadge2,
      title: t.auth.slideTitle2,
      desc: t.auth.slideDesc2,
      tint: theme.teal,
      soft: theme.tealSoft,
    },
    {
      badge: t.auth.slideBadge3,
      title: t.auth.slideTitle3,
      desc: t.auth.slideDesc3,
      tint: theme.success,
      soft: theme.successSoft,
    },
    {
      badge: t.auth.slideBadge4,
      title: t.auth.slideTitle4,
      desc: t.auth.slideDesc4,
      tint: theme.coral,
      soft: theme.coralSoft,
    },
    {
      badge: t.auth.slideBadge5,
      title: t.auth.slideTitle5,
      desc: t.auth.slideDesc5,
      tint: theme.accentPurple,
      soft: theme.accentPurpleSoft,
    },
  ];

  const artBorderColor =
    scheme === 'dark' ? 'rgba(104, 92, 255, 0.32)' : 'rgba(91, 78, 255, 0.12)';

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const w = Math.floor(e.nativeEvent.layout.width);
        if (w > 0 && w !== pageWidth) {
          setPageWidth(w);
        }
      }}>
      {/* Interactive 5-Step Selector Bar */}
      <View style={[styles.stepTabsWrap, { backgroundColor: theme.surfaceElevated }]}>
        {stepTitles.map((label, idx) => {
          const selected = activeSlide === idx;
          return (
            <Pressable
              key={label}
              onPress={() => goToSlide(idx)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${idx + 1}. ${label}`}
              style={({ pressed }) => [
                styles.stepTab,
                selected && { flex: 2.1, backgroundColor: theme.surface },
                selected && cardStyle,
                pressed && styles.pressed,
              ]}>
              <View
                style={[
                  styles.stepNumber,
                  {
                    backgroundColor: selected ? theme.primary : theme.primarySoft,
                  },
                ]}>
                <ThemedText
                  style={[
                    styles.stepNumberText,
                    { color: selected ? '#FFFFFF' : theme.primary },
                  ]}>
                  {idx + 1}
                </ThemedText>
              </View>
              {selected && (
                <ThemedText
                  style={[styles.stepTabLabel, { color: theme.text }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}>
                  {label}
                </ThemedText>
              )}
            </Pressable>
          );
        })}
      </View>

      {/* Swipeable Onboarding / Guide Slides */}
      {pageWidth > 0 && (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          onMomentumScrollEnd={handleMomentumEnd}
          scrollEventThrottle={16}>
          {slideMeta.map((meta, idx) => (
            <View key={meta.badge} style={{ width: pageWidth }}>
              <View style={[styles.slideCard, cardStyle]}>
                {/* Visual Stage */}
                <View
                  style={[
                    styles.artStage,
                    {
                      backgroundColor: idx === 1 || idx === 3 ? theme.surfaceElevated : '#F5F3FF',
                      borderColor: artBorderColor,
                    },
                  ]}>
                  {idx === 0 && (
                    <Image
                      source={require('@/assets/images/welcome-focus.png')}
                      style={styles.illustration}
                      contentFit="contain"
                      transition={220}
                    />
                  )}

                  {idx === 1 && (
                    <View style={styles.stagePreviewWrap}>
                      <View style={styles.scheduleTimeCards}>
                        <View
                          style={[
                            styles.scheduleTimeChip,
                            { backgroundColor: theme.surface, borderColor: theme.border },
                          ]}>
                          <ThemedText type="small" themeColor="textSecondary">
                            {t.schedule.startTime}
                          </ThemedText>
                          <ThemedText type="smallBold" style={{ color: theme.primary }}>
                            9:00 AM
                          </ThemedText>
                        </View>
                        <SymbolView
                          name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
                          size={16}
                          tintColor={theme.teal}
                        />
                        <View
                          style={[
                            styles.scheduleTimeChip,
                            { backgroundColor: theme.surface, borderColor: theme.border },
                          ]}>
                          <ThemedText type="small" themeColor="textSecondary">
                            {t.schedule.endTime}
                          </ThemedText>
                          <ThemedText type="smallBold" style={{ color: theme.teal }}>
                            11:00 PM
                          </ThemedText>
                        </View>
                      </View>
                      <View style={styles.miniDaysRow}>
                        {t.schedule.daysShort.map((day, dIdx) => {
                          const on = dIdx < 5;
                          return (
                            <View
                              key={day}
                              style={[
                                styles.miniDayPill,
                                { backgroundColor: on ? theme.primary : theme.surface },
                              ]}>
                              <ThemedText
                                style={[
                                  styles.miniDayText,
                                  { color: on ? '#FFFFFF' : theme.textSecondary },
                                ]}
                                numberOfLines={1}>
                                {day.slice(0, 2)}
                              </ThemedText>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {idx === 2 && (
                    <Image
                      source={require('@/assets/images/welcome-alarms.png')}
                      style={styles.illustration}
                      contentFit="contain"
                      transition={220}
                    />
                  )}

                  {idx === 3 && (
                    <View style={styles.stagePreviewWrap}>
                      <View style={styles.miniStatsRow}>
                        <View
                          style={[
                            styles.miniStatTile,
                            { backgroundColor: theme.surface, borderColor: theme.border },
                          ]}>
                          <ThemedText style={[styles.miniStatNum, { color: theme.primary }]}>
                            2h 30m
                          </ThemedText>
                          <ThemedText style={styles.miniStatLbl} themeColor="textSecondary">
                            {t.auth.statsPreviewToday}
                          </ThemedText>
                        </View>
                        <View
                          style={[
                            styles.miniStatTile,
                            { backgroundColor: theme.surface, borderColor: theme.border },
                          ]}>
                          <ThemedText style={[styles.miniStatNum, { color: theme.coral }]}>
                            5 {t.stats.daysUnit}
                          </ThemedText>
                          <ThemedText style={styles.miniStatLbl} themeColor="textSecondary">
                            {t.auth.statsPreviewStreak}
                          </ThemedText>
                        </View>
                      </View>
                      <View style={styles.miniChartRow}>
                        {[38, 65, 50, 88, 72, 95, 60].map((pct, barIdx) => (
                          <View key={barIdx} style={styles.miniBarCol}>
                            <View
                              style={[
                                styles.miniBarFill,
                                {
                                  height: `${pct}%`,
                                  backgroundColor: barIdx === 5 ? theme.primary : theme.teal + 'B5',
                                },
                              ]}
                            />
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {idx === 4 && (
                    <Image
                      source={require('@/assets/images/welcome-sync.png')}
                      style={styles.illustration}
                      contentFit="contain"
                      transition={220}
                    />
                  )}

                  <View style={[styles.floatingBadge, { backgroundColor: meta.soft }]}>
                    <View style={[styles.badgeDot, { backgroundColor: meta.tint }]} />
                    <ThemedText
                      style={[styles.floatingBadgeText, { color: meta.tint }]}
                      numberOfLines={1}>
                      {meta.badge}
                    </ThemedText>
                  </View>
                </View>

                {/* Title & Description */}
                <View style={styles.copyWrap}>
                  <ThemedText
                    type="subtitle"
                    style={styles.slideTitle}
                    numberOfLines={2}
                    adjustsFontSizeToFit
                    minimumFontScale={0.84}>
                    {meta.title}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.slideDesc}>
                    {meta.desc}
                  </ThemedText>
                </View>

                {/* Slide 1 Interactive: Starter Rhythm Simulator + Individual Timer note */}
                {idx === 0 && (
                  <View
                    style={[
                      styles.interactiveBox,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.border,
                      },
                    ]}>
                    <View style={styles.rhythmHeader}>
                      <View style={styles.miniRingWrap}>
                        <Svg
                          width={MINI_RING_SIZE}
                          height={MINI_RING_SIZE}
                          viewBox={`0 0 ${MINI_RING_SIZE} ${MINI_RING_SIZE}`}>
                          <Circle
                            cx={MINI_CENTER}
                            cy={MINI_CENTER}
                            r={MINI_RADIUS}
                            stroke={theme.successSoft}
                            strokeWidth={MINI_STROKE}
                            fill="none"
                          />
                          <AnimatedCircle
                            cx={MINI_CENTER}
                            cy={MINI_CENTER}
                            r={MINI_RADIUS}
                            stroke={rhythmAccent}
                            strokeWidth={MINI_STROKE}
                            strokeLinecap="round"
                            strokeDasharray={`${MINI_CIRCUMFERENCE} ${MINI_CIRCUMFERENCE}`}
                            animatedProps={animatedRingProps}
                            transform={`rotate(-90 ${MINI_CENTER} ${MINI_CENTER})`}
                            fill="none"
                          />
                        </Svg>
                        <View style={styles.miniRingCenter}>
                          <ThemedText style={[styles.miniRingNumber, { color: rhythmAccent }]}>
                            {activeRhythmOption.focusMinutes}m
                          </ThemedText>
                        </View>
                      </View>

                      <View style={styles.rhythmMetaText}>
                        <ThemedText type="smallBold" numberOfLines={1}>
                          {mode === 'onboarding' ? t.auth.rhythmLabel : t.auth.stepFocus}
                        </ThemedText>
                        <ThemedText
                          type="small"
                          themeColor="textSecondary"
                          numberOfLines={2}
                          style={styles.summaryLine}>
                          {summaryText}
                        </ThemedText>
                      </View>
                    </View>

                    <View style={styles.chipsRow}>
                      {STARTER_RHYTHMS.map((opt) => {
                        const selected = opt.id === selectedRhythm;
                        const optAccent = theme[opt.accentKey];
                        return (
                          <Pressable
                            key={opt.id}
                            onPress={() => {
                              triggerSelectionHaptic();
                              onSelectRhythm(opt.id);
                            }}
                            style={({ pressed }) => [
                              styles.rhythmChip,
                              {
                                backgroundColor: selected ? optAccent : theme.surface,
                                borderColor: selected ? optAccent : theme.border,
                              },
                              pressed && styles.pressed,
                            ]}>
                            <ThemedText
                              style={[
                                styles.rhythmChipText,
                                { color: selected ? '#FFFFFF' : theme.text },
                              ]}
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.78}>
                              {rhythmLabels[opt.id]}
                            </ThemedText>
                          </Pressable>
                        );
                      })}
                    </View>

                    <View style={[styles.infoPillRow, { backgroundColor: theme.surface }]}>
                      <SymbolView
                        name={{ ios: 'timer', android: 'timer', web: 'timer' }}
                        size={13}
                        tintColor={theme.primary}
                      />
                      <ThemedText type="small" themeColor="textSecondary" style={styles.infoPillText}>
                        {t.auth.individualNoteChip}
                      </ThemedText>
                    </View>
                  </View>
                )}

                {/* Slide 2 Interactive: Schedule & Mode Highlights */}
                {idx === 1 && (
                  <View
                    style={[
                      styles.interactiveBox,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.border,
                      },
                    ]}>
                    <View style={styles.infoPillRow}>
                      <SymbolView
                        name={{ ios: 'calendar', android: 'calendar_today', web: 'calendar_today' }}
                        size={14}
                        tintColor={theme.teal}
                      />
                      <ThemedText type="smallBold" style={styles.infoPillText}>
                        {t.auth.schedulePreviewDays}
                      </ThemedText>
                    </View>
                    <View style={styles.infoPillRow}>
                      <SymbolView
                        name={{ ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' }}
                        size={14}
                        tintColor={theme.primary}
                      />
                      <ThemedText type="small" themeColor="textSecondary" style={styles.infoPillText}>
                        {t.auth.schedulePreviewModes}
                      </ThemedText>
                    </View>
                  </View>
                )}

                {/* Slide 3 Interactive: Live Chime & Voice Preview + Contextual Permissions */}
                {idx === 2 && (
                  <View
                    style={[
                      styles.interactiveBox,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.border,
                      },
                    ]}>
                    <Pressable
                      onPress={() => void handlePreviewAlarm()}
                      style={({ pressed }) => [
                        styles.previewAlarmBtn,
                        {
                          backgroundColor: previewPlaying ? theme.success : theme.primary,
                        },
                        pressed && styles.pressed,
                      ]}>
                      <Animated.View style={animatedWaveStyle}>
                        <SymbolView
                          name={{
                            ios: previewPlaying ? 'waveform' : 'bell.and.waves.left.and.right.fill',
                            android: previewPlaying ? 'graphic_eq' : 'notifications_active',
                            web: previewPlaying ? 'graphic_eq' : 'notifications_active',
                          }}
                          size={18}
                          tintColor="#FFFFFF"
                        />
                      </Animated.View>
                      <ThemedText
                        style={styles.previewAlarmText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.82}>
                        {previewPlaying ? t.auth.previewAlarmPlaying : t.auth.previewAlarmBtn}
                      </ThemedText>
                    </Pressable>

                    <View style={styles.toggleRow}>
                      <Pressable
                        onPress={() => {
                          triggerSelectionHaptic();
                          void updateSettings({ soundEnabled: !settings.soundEnabled });
                        }}
                        style={({ pressed }) => [
                          styles.quickTogglePill,
                          {
                            backgroundColor: settings.soundEnabled
                              ? theme.primarySoft
                              : theme.surface,
                            borderColor: settings.soundEnabled ? theme.primary : theme.border,
                          },
                          pressed && styles.pressed,
                        ]}>
                        <SymbolView
                          name={{
                            ios: settings.soundEnabled ? 'speaker.wave.2.fill' : 'speaker.slash.fill',
                            android: settings.soundEnabled ? 'volume_up' : 'volume_off',
                            web: settings.soundEnabled ? 'volume_up' : 'volume_off',
                          }}
                          size={15}
                          tintColor={settings.soundEnabled ? theme.primary : theme.textSecondary}
                        />
                        <ThemedText
                          style={[
                            styles.quickToggleText,
                            { color: settings.soundEnabled ? theme.primary : theme.textSecondary },
                          ]}
                          numberOfLines={1}>
                          {t.auth.soundToggle}
                        </ThemedText>
                      </Pressable>

                      <Pressable
                        onPress={() => {
                          triggerSelectionHaptic();
                          void updateSettings({ voiceEnabled: !settings.voiceEnabled });
                        }}
                        style={({ pressed }) => [
                          styles.quickTogglePill,
                          {
                            backgroundColor: settings.voiceEnabled
                              ? theme.successSoft
                              : theme.surface,
                            borderColor: settings.voiceEnabled ? theme.success : theme.border,
                          },
                          pressed && styles.pressed,
                        ]}>
                        <SymbolView
                          name={{
                            ios: settings.voiceEnabled ? 'mic.fill' : 'mic.slash.fill',
                            android: settings.voiceEnabled ? 'record_voice_over' : 'voice_over_off',
                            web: settings.voiceEnabled ? 'record_voice_over' : 'voice_over_off',
                          }}
                          size={15}
                          tintColor={settings.voiceEnabled ? theme.success : theme.textSecondary}
                        />
                        <ThemedText
                          style={[
                            styles.quickToggleText,
                            { color: settings.voiceEnabled ? theme.success : theme.textSecondary },
                          ]}
                          numberOfLines={1}>
                          {t.auth.voiceToggle}
                        </ThemedText>
                      </Pressable>
                    </View>

                    {Platform.OS !== 'web' && (
                      <View
                        style={[
                          styles.permSlideBox,
                          { backgroundColor: theme.surface, borderColor: theme.border },
                        ]}>
                        <ThemedText type="smallBold" style={styles.permSlideTitle}>
                          {t.auth.permissionSlideTitle}
                        </ThemedText>
                        <View style={styles.permActionRow}>
                          <ThemedText type="small" style={styles.permLabel}>
                            {notificationsGranted
                              ? t.schedule.notificationsOk
                              : t.schedule.notificationsMissing}
                          </ThemedText>
                          {notificationsGranted ? (
                            <View style={[styles.permBadge, { backgroundColor: theme.successSoft }]}>
                              <ThemedText style={[styles.permBadgeText, { color: theme.success }]}>
                                {t.auth.permissionGrantedBadge}
                              </ThemedText>
                            </View>
                          ) : (
                            <Pressable
                              onPress={() => void requestNotificationsWithSync(true)}
                              style={[styles.permBtn, { backgroundColor: theme.primary }]}>
                              <ThemedText style={styles.permBtnText}>
                                {t.schedule.requestPermission}
                              </ThemedText>
                            </Pressable>
                          )}
                        </View>

                        {Platform.OS === 'android' && (
                          <View style={styles.permActionRow}>
                            <ThemedText type="small" style={styles.permLabel}>
                              {exactAlarmGranted
                                ? t.schedule.exactAlarmOk
                                : t.schedule.exactAlarmMissing}
                            </ThemedText>
                            {exactAlarmGranted ? (
                              <View
                                style={[styles.permBadge, { backgroundColor: theme.successSoft }]}>
                                <ThemedText
                                  style={[styles.permBadgeText, { color: theme.success }]}>
                                  {t.auth.permissionGrantedBadge}
                                </ThemedText>
                              </View>
                            ) : (
                              <Pressable
                                onPress={() => void handleExactAlarmFromSlide()}
                                style={[styles.permBtn, { backgroundColor: theme.warning }]}>
                                <ThemedText style={styles.permBtnText}>
                                  {t.auth.grantExactAlarmBtn}
                                </ThemedText>
                              </Pressable>
                            )}
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                )}

                {/* Slide 4 Interactive: Stats & Streaks Summary */}
                {idx === 3 && (
                  <View
                    style={[
                      styles.interactiveBox,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.border,
                      },
                    ]}>
                    <View style={styles.infoPillRow}>
                      <SymbolView
                        name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }}
                        size={15}
                        tintColor={theme.coral}
                      />
                      <ThemedText type="smallBold" style={styles.infoPillText}>
                        {t.auth.statsPreviewChart}
                      </ThemedText>
                    </View>
                  </View>
                )}

                {/* Slide 5 Interactive: Sync / Backup / Guest Mode Explorer */}
                {idx === 4 && (
                  <View
                    style={[
                      styles.interactiveBox,
                      {
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.border,
                      },
                    ]}>
                    <View style={styles.syncChipRow}>
                      {syncFeatureOptions.map((item) => {
                        const active = item.id === selectedSyncFeature;
                        return (
                          <Pressable
                            key={item.id}
                            onPress={() => {
                              triggerSelectionHaptic();
                              setSelectedSyncFeature(item.id);
                            }}
                            style={({ pressed }) => [
                              styles.syncIconPill,
                              {
                                backgroundColor: active ? item.softBg : theme.surface,
                                borderColor: active ? item.tint : theme.border,
                              },
                              pressed && styles.pressed,
                            ]}>
                            <SymbolView name={item.icon} size={17} tintColor={item.tint} />
                          </Pressable>
                        );
                      })}
                    </View>

                    <View style={styles.syncDetailRow}>
                      <View style={[styles.syncDetailIcon, { backgroundColor: activeSyncItem.softBg }]}>
                        <SymbolView
                          name={activeSyncItem.icon}
                          size={18}
                          tintColor={activeSyncItem.tint}
                        />
                      </View>
                      <View style={styles.syncDetailText}>
                        <ThemedText type="smallBold" numberOfLines={1}>
                          {activeSyncItem.title}
                        </ThemedText>
                        <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
                          {activeSyncItem.desc}
                        </ThemedText>
                      </View>
                    </View>
                  </View>
                )}
              </View>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Pagination Dots + Next Chip */}
      <View style={styles.pagerFooter}>
        <View style={styles.dotsRow}>
          {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => {
            const active = activeSlide === idx;
            return (
              <Pressable
                key={idx}
                onPress={() => goToSlide(idx)}
                hitSlop={8}
                style={[
                  styles.dot,
                  {
                    width: active ? 22 : 7,
                    backgroundColor: active ? theme.primary : theme.border,
                  },
                ]}
              />
            );
          })}
        </View>

        {activeSlide < TOTAL_SLIDES - 1 && (
          <Pressable
            onPress={() => goToSlide(activeSlide + 1)}
            style={({ pressed }) => [
              styles.nextPill,
              { backgroundColor: theme.primarySoft },
              pressed && styles.pressed,
            ]}>
            <ThemedText style={[styles.nextPillText, { color: theme.primary }]}>
              {t.auth.nextStep}
            </ThemedText>
            <SymbolView
              name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
              size={14}
              tintColor={theme.primary}
            />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: '100%',
    gap: 12,
  },
  stepTabsWrap: {
    flexDirection: 'row',
    borderRadius: Radius.pill,
    padding: 4,
    gap: 4,
  },
  stepTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: Radius.pill,
  },
  stepNumber: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
  },
  stepTabLabel: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  slideCard: {
    borderRadius: Radius.xl,
    padding: 14,
    gap: 12,
  },
  artStage: {
    width: '100%',
    height: 152,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
    paddingHorizontal: 14,
  },
  illustration: {
    width: 136,
    height: 136,
  },
  stagePreviewWrap: {
    width: '100%',
    gap: 10,
    paddingTop: 22,
  },
  scheduleTimeCards: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  scheduleTimeChip: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  miniDaysRow: {
    flexDirection: 'row',
    gap: 5,
    justifyContent: 'center',
  },
  miniDayPill: {
    flex: 1,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  miniDayText: {
    fontSize: 10,
    fontWeight: '700',
  },
  miniStatsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniStatTile: {
    flex: 1,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  miniStatNum: {
    fontSize: 15,
    fontWeight: '800',
  },
  miniStatLbl: {
    fontSize: 10,
  },
  miniChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 44,
    gap: 6,
    paddingHorizontal: 8,
  },
  miniBarCol: {
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  miniBarFill: {
    width: '100%',
    borderRadius: 4,
  },
  floatingBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  floatingBadgeText: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '700',
  },
  copyWrap: {
    gap: 4,
    paddingHorizontal: 2,
  },
  slideTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
  },
  slideDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  interactiveBox: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  rhythmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  miniRingWrap: {
    width: MINI_RING_SIZE,
    height: MINI_RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniRingCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniRingNumber: {
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rhythmMetaText: {
    flex: 1,
    gap: 2,
  },
  summaryLine: {
    fontSize: 12,
    lineHeight: 16,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  rhythmChip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rhythmChipText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  infoPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
  },
  infoPillText: {
    flex: 1,
    fontSize: 12,
  },
  previewAlarmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
  },
  previewAlarmText: {
    color: '#FFFFFF',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickTogglePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  quickToggleText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  permSlideBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  permSlideTitle: {
    fontSize: 12,
  },
  permActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  permLabel: {
    flex: 1,
    fontSize: 12,
  },
  permBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  permBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  permBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
  },
  permBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  syncChipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  syncIconPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  syncDetailIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  syncDetailText: {
    flex: 1,
    gap: 2,
  },
  pagerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.one,
    minHeight: 28,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    height: 7,
    borderRadius: 4,
  },
  nextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: Radius.pill,
  },
  nextPillText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
});
