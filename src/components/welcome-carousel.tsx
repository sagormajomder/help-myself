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
import { formatCompactDurationText } from '@/i18n/translations';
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

const MINI_RING_SIZE = 48;
const MINI_STROKE = 5.5;
const MINI_CENTER = MINI_RING_SIZE / 2;
const MINI_RADIUS = (MINI_RING_SIZE - MINI_STROKE) / 2;
const MINI_CIRCUMFERENCE = 2 * Math.PI * MINI_RADIUS;
const TOTAL_SLIDES = 5;
const ALARMS_SLIDE_INDEX = 2;
const SLIDE_IDS = ['focus', 'schedule', 'alarms', 'stats', 'sync'] as const;

const SAMPLE_WEEK_MINUTES = [55, 95, 75, 130, 105, 150, 85] as const;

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
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const [activeSlide, setActiveSlide] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [selectedScheduleMode, setSelectedScheduleMode] = useState<'auto' | 'manual' | 'overnight' | 'duration'>('auto');
  const [previewDays, setPreviewDays] = useState<boolean[]>([true, true, true, true, true, false, false]);
  const [selectedStatBar, setSelectedStatBar] = useState(5);
  const [selectedSyncFeature, setSelectedSyncFeature] = useState<'sync' | 'backup' | 'guest'>('sync');
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollGuardTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasAutoPromptedNotifRef = useRef(false);
  const isProgrammaticScrollRef = useRef(false);
  const activeSlideRef = useRef(0);

  useEffect(() => {
    activeSlideRef.current = activeSlide;
  }, [activeSlide]);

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
    if (stageSize.width > 0 && activeSlideRef.current > 0) {
      scrollRef.current?.scrollTo({
        x: activeSlideRef.current * stageSize.width,
        animated: false,
      });
    }
  }, [stageSize.width]);

  useEffect(() => {
    return () => {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
      }
      if (scrollGuardTimerRef.current) {
        clearTimeout(scrollGuardTimerRef.current);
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
    const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, index));
    triggerSelectionHaptic();
    setActiveSlide(clamped);
    if (stageSize.width > 0) {
      isProgrammaticScrollRef.current = true;
      if (scrollGuardTimerRef.current) {
        clearTimeout(scrollGuardTimerRef.current);
      }
      scrollGuardTimerRef.current = setTimeout(() => {
        isProgrammaticScrollRef.current = false;
        scrollGuardTimerRef.current = null;
      }, 450);
      scrollRef.current?.scrollTo({ x: clamped * stageSize.width, animated: true });
    }
  };

  const syncSlideFromOffset = (offsetX: number) => {
    if (stageSize.width <= 0) return;
    const nextIdx = Math.round(offsetX / stageSize.width);
    const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, nextIdx));
    if (clamped !== activeSlide) {
      setActiveSlide(clamped);
      triggerSelectionHaptic();
    }
  };

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    isProgrammaticScrollRef.current = false;
    syncSlideFromOffset(e.nativeEvent.contentOffset.x);
  };

  const handleScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (Platform.OS !== 'web') return;
    if (isProgrammaticScrollRef.current) return;
    syncSlideFromOffset(e.nativeEvent.contentOffset.x);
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

  const togglePreviewDay = (idx: number) => {
    triggerSelectionHaptic();
    setPreviewDays((prev) => {
      const activeCount = prev.filter(Boolean).length;
      if (prev[idx] && activeCount <= 1) return prev;
      return prev.map((val, i) => (i === idx ? !val : val));
    });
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

  const scheduleModeOptions: {
    id: 'auto' | 'manual' | 'overnight' | 'duration';
    icon: React.ComponentProps<typeof SymbolView>['name'];
    title: string;
    desc: string;
    tint: string;
    softBg: string;
  }[] = [
    {
      id: 'auto',
      icon: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
      title: t.auth.scheduleChipAuto,
      desc: t.auth.scheduleChipAutoDesc,
      tint: theme.teal,
      softBg: theme.tealSoft,
    },
    {
      id: 'manual',
      icon: { ios: 'hand.tap.fill', android: 'touch_app', web: 'touch_app' },
      title: t.auth.scheduleChipManual,
      desc: t.auth.scheduleChipManualDesc,
      tint: theme.primary,
      softBg: theme.primarySoft,
    },
    {
      id: 'overnight',
      icon: { ios: 'moon.stars.fill', android: 'nights_stay', web: 'nights_stay' },
      title: t.auth.scheduleChipOvernight,
      desc: t.auth.scheduleChipOvernightDesc,
      tint: theme.accentPurple,
      softBg: theme.accentPurpleSoft,
    },
    {
      id: 'duration',
      icon: { ios: 'hourglass', android: 'hourglass_top', web: 'hourglass_top' },
      title: t.auth.scheduleChipDuration,
      desc: t.auth.scheduleChipDurationDesc,
      tint: theme.coral,
      softBg: theme.coralSoft,
    },
  ];

  const activeScheduleItem =
    scheduleModeOptions.find((item) => item.id === selectedScheduleMode) ?? scheduleModeOptions[0];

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
      stageLightBg: '#F4F2FF',
    },
    {
      badge: t.auth.slideBadge2,
      title: t.auth.slideTitle2,
      desc: t.auth.slideDesc2,
      tint: theme.teal,
      soft: theme.tealSoft,
      stageLightBg: '#EFF9FC',
    },
    {
      badge: t.auth.slideBadge3,
      title: t.auth.slideTitle3,
      desc: t.auth.slideDesc3,
      tint: theme.success,
      soft: theme.successSoft,
      stageLightBg: '#EFFAF5',
    },
    {
      badge: t.auth.slideBadge4,
      title: t.auth.slideTitle4,
      desc: t.auth.slideDesc4,
      tint: theme.coral,
      soft: theme.coralSoft,
      stageLightBg: '#FFF4F1',
    },
    {
      badge: t.auth.slideBadge5,
      title: t.auth.slideTitle5,
      desc: t.auth.slideDesc5,
      tint: theme.accentPurple,
      soft: theme.accentPurpleSoft,
      stageLightBg: '#F6F1FF',
    },
  ];

  const activeMeta = slideMeta[activeSlide];
  const selectedDayLabel = t.schedule.daysShort[selectedStatBar] ?? '';
  const selectedDayMinutes = SAMPLE_WEEK_MINUTES[selectedStatBar] ?? 150;
  const maxSampleMinutes = Math.max(...SAMPLE_WEEK_MINUTES);

  return (
    <View style={styles.root}>
      {/* Interactive 5-Step Selector Bar */}
      <View style={[styles.stepTabsWrap, { backgroundColor: theme.surfaceElevated }]}>
        {stepTitles.map((label, idx) => {
          const selected = activeSlide === idx;
          const stepAccent = slideMeta[idx].tint;
          const stepSoft = slideMeta[idx].soft;
          return (
            <Pressable
              key={SLIDE_IDS[idx]}
              onPress={() => goToSlide(idx)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${idx + 1}. ${label}`}
              style={({ pressed }) => [
                styles.stepTab,
                selected && { flex: 2.8, backgroundColor: theme.surface },
                selected && cardStyle,
                pressed && styles.pressed,
              ]}>
              <View
                style={[
                  styles.stepNumber,
                  {
                    backgroundColor: selected ? stepAccent : stepSoft,
                  },
                ]}>
                <ThemedText
                  style={[
                    styles.stepNumberText,
                    { color: selected ? '#FFFFFF' : stepAccent },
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

      {/* Fixed-Viewport Carousel Stage (zero height jump across slides) */}
      <View
        style={styles.carouselStage}
        onLayout={(e) => {
          const w = Math.floor(e.nativeEvent.layout.width);
          const h = Math.floor(e.nativeEvent.layout.height);
          if (w > 0 && h > 0 && (w !== stageSize.width || h !== stageSize.height)) {
            setStageSize({ width: w, height: h });
          }
        }}>
        {stageSize.width > 0 && stageSize.height > 0 && (
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            onMomentumScrollEnd={handleMomentumEnd}
            onScroll={handleScroll}
            scrollEventThrottle={16}>
            {slideMeta.map((meta, idx) => (
              <View
                key={SLIDE_IDS[idx]}
                style={{ width: stageSize.width, height: stageSize.height }}>
                <ScrollView
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.slideScrollContent}>
                  <View style={[styles.slideCard, cardStyle]}>
                    {/* Visual Showcase Stage */}
                    <View
                      style={[
                        styles.artStage,
                        {
                          backgroundColor:
                            scheme === 'dark' ? theme.surfaceElevated : meta.stageLightBg,
                          borderColor:
                            scheme === 'dark' ? `${meta.tint}3D` : `${meta.tint}26`,
                        },
                      ]}>
                      <View
                        style={[
                          styles.floatingBadge,
                          { backgroundColor: theme.surface, borderColor: `${meta.tint}35` },
                        ]}>
                        <View style={[styles.badgeDot, { backgroundColor: meta.tint }]} />
                        <ThemedText
                          style={[styles.floatingBadgeText, { color: meta.tint }]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.82}>
                          {meta.badge}
                        </ThemedText>
                      </View>

                      <View style={styles.stageBody}>
                        {idx === 0 && (
                          <Image
                            source={require('@/assets/images/welcome-focus.webp')}
                            style={styles.illustration}
                            contentFit="contain"
                            transition={220}
                          />
                        )}

                        {idx === 1 && (
                          <View style={styles.stagePreviewWrap}>
                            {selectedScheduleMode === 'duration' ? (
                              <View
                                style={[
                                  styles.durationPreviewCard,
                                  {
                                    backgroundColor: theme.surface,
                                    borderColor: theme.coral + '55',
                                  },
                                ]}>
                                <ThemedText
                                  style={styles.miniChipCaption}
                                  themeColor="textSecondary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.85}>
                                  {t.schedule.modeDuration}
                                </ThemedText>
                                <ThemedText
                                  type="smallBold"
                                  style={[styles.durationPreviewTargetText, { color: theme.coral }]}
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.85}>
                                  {t.auth.durationPreviewTarget}
                                </ThemedText>
                                <ThemedText
                                  style={styles.miniChipCaption}
                                  themeColor="textSecondary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.82}>
                                  {t.auth.durationPreviewAnytime}
                                </ThemedText>
                              </View>
                            ) : (
                              <>
                                <View style={styles.scheduleTimeCards}>
                                  <View
                                    style={[
                                      styles.scheduleTimeChip,
                                      { backgroundColor: theme.surface, borderColor: theme.border },
                                    ]}>
                                    <ThemedText style={styles.miniChipCaption} themeColor="textSecondary">
                                      {t.schedule.startTime}
                                    </ThemedText>
                                    <ThemedText
                                      type="smallBold"
                                      style={[styles.scheduleTimeValue, { color: theme.primary }]}
                                      numberOfLines={1}
                                      adjustsFontSizeToFit
                                      minimumFontScale={0.82}>
                                      {selectedScheduleMode === 'overnight' ? '8:00 PM' : '9:00 AM'}
                                    </ThemedText>
                                  </View>
                                  <SymbolView
                                    name={{
                                      ios: 'arrow.right',
                                      android: 'arrow_forward',
                                      web: 'arrow_forward',
                                    }}
                                    size={16}
                                    tintColor={theme.teal}
                                  />
                                  <View
                                    style={[
                                      styles.scheduleTimeChip,
                                      { backgroundColor: theme.surface, borderColor: theme.border },
                                    ]}>
                                    <ThemedText style={styles.miniChipCaption} themeColor="textSecondary">
                                      {t.schedule.endTime}
                                    </ThemedText>
                                    <ThemedText
                                      type="smallBold"
                                      style={[styles.scheduleTimeValue, { color: theme.teal }]}
                                      numberOfLines={1}
                                      adjustsFontSizeToFit
                                      minimumFontScale={0.82}>
                                      {selectedScheduleMode === 'overnight' ? '2:00 AM' : '11:00 PM'}
                                    </ThemedText>
                                  </View>
                                </View>

                                <View style={styles.miniDaysRow}>
                                  {t.schedule.daysShort.map((day, dIdx) => {
                                    const on = previewDays[dIdx] ?? false;
                                    return (
                                      <Pressable
                                        key={dIdx}
                                        onPress={() => togglePreviewDay(dIdx)}
                                        style={({ pressed }) => [
                                          styles.miniDayPill,
                                          {
                                            backgroundColor: on ? theme.teal : theme.surface,
                                            borderColor: on ? theme.teal : theme.border,
                                          },
                                          pressed && styles.pressed,
                                        ]}>
                                        <ThemedText
                                          style={[
                                            styles.miniDayText,
                                            { color: on ? '#FFFFFF' : theme.textSecondary },
                                          ]}
                                          numberOfLines={1}
                                          adjustsFontSizeToFit
                                          minimumFontScale={0.68}>
                                          {day}
                                        </ThemedText>
                                      </Pressable>
                                    );
                                  })}
                                </View>
                              </>
                            )}
                          </View>
                        )}

                        {idx === 2 && (
                          <Image
                            source={require('@/assets/images/welcome-alarms.webp')}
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
                                <ThemedText
                                  style={[styles.miniStatNum, { color: theme.primary }]}
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.82}>
                                  {formatCompactDurationText(selectedDayMinutes, settings.language)}
                                </ThemedText>
                                <ThemedText
                                  style={styles.miniStatLbl}
                                  themeColor="textSecondary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.75}>
                                  {selectedDayLabel} · {t.auth.statsPreviewToday}
                                </ThemedText>
                              </View>
                              <View
                                style={[
                                  styles.miniStatTile,
                                  { backgroundColor: theme.surface, borderColor: theme.border },
                                ]}>
                                <ThemedText
                                  style={[styles.miniStatNum, { color: theme.coral }]}
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.82}>
                                  5 {t.stats.daysUnit}
                                </ThemedText>
                                <ThemedText
                                  style={styles.miniStatLbl}
                                  themeColor="textSecondary"
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.75}>
                                  {t.auth.statsPreviewStreak}
                                </ThemedText>
                              </View>
                            </View>

                            <View style={styles.miniChartRow}>
                              {SAMPLE_WEEK_MINUTES.map((mins, barIdx) => {
                                const pct = Math.round((mins / maxSampleMinutes) * 100);
                                const activeBar = barIdx === selectedStatBar;
                                return (
                                  <Pressable
                                    key={barIdx}
                                    onPress={() => {
                                      triggerSelectionHaptic();
                                      setSelectedStatBar(barIdx);
                                    }}
                                    style={styles.miniBarCol}>
                                    <View style={styles.miniBarTrack}>
                                      <View
                                        style={[
                                          styles.miniBarFill,
                                          {
                                            height: `${pct}%`,
                                            backgroundColor: activeBar
                                              ? theme.coral
                                              : theme.primary + '55',
                                          },
                                        ]}
                                      />
                                    </View>
                                    <ThemedText
                                      style={[
                                        styles.miniBarDayLbl,
                                        {
                                          color: activeBar ? theme.coral : theme.textMuted,
                                          fontWeight: activeBar ? '800' : '600',
                                        },
                                      ]}
                                      numberOfLines={1}
                                      adjustsFontSizeToFit
                                      minimumFontScale={0.68}>
                                      {t.schedule.daysShort[barIdx] ?? ''}
                                    </ThemedText>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        )}

                        {idx === 4 && (
                          <Image
                            source={require('@/assets/images/welcome-sync.webp')}
                            style={styles.illustration}
                            contentFit="contain"
                            transition={220}
                          />
                        )}
                      </View>
                    </View>

                    {/* Title & Description */}
                    <View style={styles.copyWrap}>
                      <ThemedText type="subtitle" style={styles.slideTitle}>
                        {meta.title}
                      </ThemedText>
                      <ThemedText
                        type="small"
                        themeColor="textSecondary"
                        style={styles.slideDesc}>
                        {meta.desc}
                      </ThemedText>
                    </View>

                    {/* Structured Bento Interactive Module (balanced across all 5 slides) */}
                    {idx === 0 && (
                      <View
                        style={[
                          styles.bentoBox,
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
                            <ThemedText type="smallBold">
                              {mode === 'onboarding' ? t.auth.rhythmLabel : t.auth.stepFocus}
                            </ThemedText>
                            <ThemedText
                              type="small"
                              themeColor="textSecondary"
                              style={styles.summaryLine}>
                              {summaryText}
                            </ThemedText>
                          </View>
                        </View>

                        <View style={styles.chipsRow}>
                          {STARTER_RHYTHMS.map((opt) => {
                            const selected = opt.id === selectedRhythm;
                            const optAccent = theme[opt.accentKey];
                            const shortName = rhythmLabels[opt.id].replace(/^\S+\s+/, '');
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
                                    styles.rhythmChipRatio,
                                    { color: selected ? '#FFFFFF' : optAccent },
                                  ]}
                                  numberOfLines={1}>
                                  {opt.focusMinutes}/{opt.restMinutes}
                                </ThemedText>
                                <ThemedText
                                  style={[
                                    styles.rhythmChipText,
                                    { color: selected ? '#FFFFFF' : theme.text },
                                  ]}
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.8}>
                                  {shortName}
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
                          <ThemedText
                            type="small"
                            themeColor="textSecondary"
                            style={styles.infoPillText}>
                            {t.auth.individualNoteChip}
                          </ThemedText>
                        </View>
                      </View>
                    )}

                    {idx === 1 && (
                      <View
                        style={[
                          styles.bentoBox,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: theme.border,
                          },
                        ]}>
                        <View style={styles.scheduleGridRow}>
                          {scheduleModeOptions.map((item) => {
                            const active = item.id === selectedScheduleMode;
                            return (
                              <Pressable
                                key={item.id}
                                onPress={() => {
                                  triggerSelectionHaptic();
                                  setSelectedScheduleMode(item.id);
                                }}
                                style={({ pressed }) => [
                                  styles.scheduleGridPill,
                                  {
                                    backgroundColor: active ? item.softBg : theme.surface,
                                    borderColor: active ? item.tint : theme.border,
                                  },
                                  pressed && styles.pressed,
                                ]}>
                                <SymbolView name={item.icon} size={13} tintColor={item.tint} />
                                <ThemedText
                                  style={[
                                    styles.segmentPillText,
                                    { color: active ? item.tint : theme.text },
                                  ]}
                                  numberOfLines={1}
                                  adjustsFontSizeToFit
                                  minimumFontScale={0.78}>
                                  {item.title}
                                </ThemedText>
                              </Pressable>
                            );
                          })}
                        </View>

                        <View style={[styles.detailCard, { backgroundColor: theme.surface }]}>
                          <View
                            style={[
                              styles.detailIconBox,
                              { backgroundColor: activeScheduleItem.softBg },
                            ]}>
                            <SymbolView
                              name={activeScheduleItem.icon}
                              size={16}
                              tintColor={activeScheduleItem.tint}
                            />
                          </View>
                          <View style={styles.detailTextWrap}>
                            <ThemedText type="smallBold">
                              {activeScheduleItem.title}
                            </ThemedText>
                            <ThemedText
                              type="small"
                              themeColor="textSecondary"
                              style={styles.detailDesc}>
                              {activeScheduleItem.desc}
                            </ThemedText>
                          </View>
                        </View>

                        <View style={[styles.infoPillRow, { backgroundColor: theme.surface }]}>
                          <SymbolView
                            name={{
                              ios: 'calendar',
                              android: 'calendar_today',
                              web: 'calendar_today',
                            }}
                            size={13}
                            tintColor={theme.teal}
                          />
                          <ThemedText
                            type="small"
                            themeColor="textSecondary"
                            style={styles.infoPillText}>
                            {t.auth.schedulePreviewDays}
                          </ThemedText>
                        </View>
                      </View>
                    )}

                    {idx === 2 && (
                      <View
                        style={[
                          styles.bentoBox,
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
                                ios: previewPlaying
                                  ? 'waveform'
                                  : 'bell.and.waves.left.and.right.fill',
                                android: previewPlaying ? 'graphic_eq' : 'notifications_active',
                                web: previewPlaying ? 'graphic_eq' : 'notifications_active',
                              }}
                              size={16}
                              tintColor="#FFFFFF"
                            />
                          </Animated.View>
                          <ThemedText
                            style={styles.previewAlarmText}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.85}>
                            {previewPlaying
                              ? t.auth.previewAlarmPlaying
                              : t.auth.previewAlarmBtn}
                          </ThemedText>
                        </Pressable>

                        <View style={styles.toggleRow}>
                          <Pressable
                            onPress={() => {
                              triggerSelectionHaptic();
                              void updateSettings({ soundEnabled: !settings.soundEnabled });
                            }}
                            accessibilityLabel={t.auth.soundToggle}
                            style={({ pressed }) => [
                              styles.compactToggleBtn,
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
                                ios: settings.soundEnabled
                                  ? 'speaker.wave.2.fill'
                                  : 'speaker.slash.fill',
                                android: settings.soundEnabled ? 'volume_up' : 'volume_off',
                                web: settings.soundEnabled ? 'volume_up' : 'volume_off',
                              }}
                              size={15}
                              tintColor={
                                settings.soundEnabled ? theme.primary : theme.textSecondary
                              }
                            />
                            <ThemedText
                              style={[
                                styles.compactToggleText,
                                {
                                  color: settings.soundEnabled
                                    ? theme.primary
                                    : theme.textSecondary,
                                },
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
                            accessibilityLabel={t.auth.voiceToggle}
                            style={({ pressed }) => [
                              styles.compactToggleBtn,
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
                                android: settings.voiceEnabled
                                  ? 'record_voice_over'
                                  : 'voice_over_off',
                                web: settings.voiceEnabled
                                  ? 'record_voice_over'
                                  : 'voice_over_off',
                              }}
                              size={15}
                              tintColor={
                                settings.voiceEnabled ? theme.success : theme.textSecondary
                              }
                            />
                            <ThemedText
                              style={[
                                styles.compactToggleText,
                                {
                                  color: settings.voiceEnabled
                                    ? theme.success
                                    : theme.textSecondary,
                                },
                              ]}
                              numberOfLines={1}>
                              {t.auth.voiceToggle}
                            </ThemedText>
                          </Pressable>
                        </View>

                        {Platform.OS !== 'web' ? (
                          <View
                            style={[
                              styles.permSlideBox,
                              { backgroundColor: theme.surface, borderColor: theme.border },
                            ]}>
                            <View style={styles.permActionRow}>
                              <ThemedText
                                type="small"
                                style={styles.permLabel}>
                                {notificationsGranted
                                  ? t.schedule.notificationsOk
                                  : t.schedule.notificationsMissing}
                              </ThemedText>
                              {notificationsGranted ? (
                                <View
                                  style={[
                                    styles.permBadge,
                                    { backgroundColor: theme.successSoft },
                                  ]}>
                                  <ThemedText
                                    style={[styles.permBadgeText, { color: theme.success }]}>
                                    {t.auth.permissionGrantedBadge}
                                  </ThemedText>
                                </View>
                              ) : (
                                <Pressable
                                  onPress={() => void requestNotificationsWithSync(true)}
                                  style={({ pressed }) => [
                                    styles.permBtn,
                                    { backgroundColor: theme.primary },
                                    pressed && styles.pressed,
                                  ]}>
                                  <ThemedText style={styles.permBtnText}>
                                    {t.schedule.requestPermission}
                                  </ThemedText>
                                </Pressable>
                              )}
                            </View>

                            {Platform.OS === 'android' && (
                              <View style={[styles.permActionRow, styles.permRowDivider, { borderTopColor: theme.border }]}>
                                <ThemedText
                                  type="small"
                                  style={styles.permLabel}>
                                  {exactAlarmGranted
                                    ? t.schedule.exactAlarmOk
                                    : t.schedule.exactAlarmMissing}
                                </ThemedText>
                                {exactAlarmGranted ? (
                                  <View
                                    style={[
                                      styles.permBadge,
                                      { backgroundColor: theme.successSoft },
                                    ]}>
                                    <ThemedText
                                      style={[styles.permBadgeText, { color: theme.success }]}>
                                      {t.auth.permissionGrantedBadge}
                                    </ThemedText>
                                  </View>
                                ) : (
                                  <Pressable
                                    onPress={() => void handleExactAlarmFromSlide()}
                                    style={({ pressed }) => [
                                      styles.permBtn,
                                      { backgroundColor: theme.warning },
                                      pressed && styles.pressed,
                                    ]}>
                                    <ThemedText style={styles.permBtnText}>
                                      {t.auth.grantExactAlarmBtn}
                                    </ThemedText>
                                  </Pressable>
                                )}
                              </View>
                            )}
                          </View>
                        ) : (
                          <View style={[styles.infoPillRow, { backgroundColor: theme.surface }]}>
                            <SymbolView
                              name={{
                                ios: 'speaker.wave.2.fill',
                                android: 'volume_up',
                                web: 'volume_up',
                              }}
                              size={14}
                              tintColor={theme.success}
                            />
                            <ThemedText
                              type="small"
                              themeColor="textSecondary"
                              style={styles.infoPillText}>
                              {t.auth.webPermNote}
                            </ThemedText>
                          </View>
                        )}
                      </View>
                    )}

                    {idx === 3 && (
                      <View
                        style={[
                          styles.bentoBox,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: theme.border,
                          },
                        ]}>
                        <View style={[styles.detailCard, { backgroundColor: theme.surface }]}>
                          <View
                            style={[
                              styles.detailIconBox,
                              { backgroundColor: theme.coralSoft },
                            ]}>
                            <SymbolView
                              name={{
                                ios: 'chart.bar.fill',
                                android: 'bar_chart',
                                web: 'bar_chart',
                              }}
                              size={16}
                              tintColor={theme.coral}
                            />
                          </View>
                          <View style={styles.detailTextWrap}>
                            <ThemedText type="smallBold">
                              {selectedDayLabel} · {formatCompactDurationText(selectedDayMinutes, settings.language)}
                            </ThemedText>
                            <ThemedText
                              type="small"
                              themeColor="textSecondary"
                              style={styles.detailDesc}>
                              {t.auth.statsHintTapBar}
                            </ThemedText>
                          </View>
                        </View>

                        <View style={[styles.infoPillRow, { backgroundColor: theme.surface }]}>
                          <SymbolView
                            name={{
                              ios: 'flame.fill',
                              android: 'local_fire_department',
                              web: 'local_fire_department',
                            }}
                            size={13}
                            tintColor={theme.coral}
                          />
                          <ThemedText
                            type="small"
                            themeColor="textSecondary"
                            style={styles.infoPillText}>
                            {t.auth.statsPreviewChart}
                          </ThemedText>
                        </View>

                        <View style={[styles.infoPillRow, { backgroundColor: theme.surface }]}>
                          <SymbolView
                            name={{
                              ios: 'lock.shield.fill',
                              android: 'verified_user',
                              web: 'verified_user',
                            }}
                            size={13}
                            tintColor={theme.primary}
                          />
                          <ThemedText
                            type="small"
                            themeColor="textSecondary"
                            style={styles.infoPillText}>
                            {t.auth.statsOfflineBadge}
                          </ThemedText>
                        </View>
                      </View>
                    )}

                    {idx === 4 && (
                      <View
                        style={[
                          styles.bentoBox,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: theme.border,
                          },
                        ]}>
                        <View style={styles.segmentRow}>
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
                                <SymbolView name={item.icon} size={16} tintColor={item.tint} />
                              </Pressable>
                            );
                          })}
                        </View>

                        <View style={[styles.detailCard, { backgroundColor: theme.surface }]}>
                          <View
                            style={[
                              styles.detailIconBox,
                              { backgroundColor: activeSyncItem.softBg },
                            ]}>
                            <SymbolView
                              name={activeSyncItem.icon}
                              size={17}
                              tintColor={activeSyncItem.tint}
                            />
                          </View>
                          <View style={styles.detailTextWrap}>
                            <ThemedText type="smallBold">
                              {activeSyncItem.title}
                            </ThemedText>
                            <ThemedText
                              type="small"
                              themeColor="textSecondary"
                              style={styles.detailDesc}>
                              {activeSyncItem.desc}
                            </ThemedText>
                          </View>
                        </View>
                      </View>
                    )}
                  </View>
                </ScrollView>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Pagination Dots + Back / Next Pills */}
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
                    backgroundColor: active ? activeMeta.tint : theme.border,
                  },
                ]}
              />
            );
          })}
        </View>

        <View style={styles.navButtonsRow}>
          {activeSlide > 0 && (
            <Pressable
              onPress={() => goToSlide(activeSlide - 1)}
              style={({ pressed }) => [
                styles.prevPill,
                { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
                size={13}
                tintColor={theme.textSecondary}
              />
              <ThemedText style={[styles.prevPillText, { color: theme.textSecondary }]}>
                {t.auth.prevStep}
              </ThemedText>
            </Pressable>
          )}

          {activeSlide < TOTAL_SLIDES - 1 && (
            <Pressable
              onPress={() => goToSlide(activeSlide + 1)}
              style={({ pressed }) => [
                styles.nextPill,
                { backgroundColor: activeMeta.soft },
                pressed && styles.pressed,
              ]}>
              <ThemedText style={[styles.nextPillText, { color: activeMeta.tint }]}>
                {t.auth.nextStep}
              </ThemedText>
              <SymbolView
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={13}
                tintColor={activeMeta.tint}
              />
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    gap: 10,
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
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: 'transparent',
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
    lineHeight: 18,
    fontWeight: '700',
    flexShrink: 1,
  },
  carouselStage: {
    flex: 1,
    width: '100%',
  },
  slideScrollContent: {
    flexGrow: 1,
    paddingBottom: 2,
  },
  slideCard: {
    flexGrow: 1,
    borderRadius: Radius.xl,
    padding: 13,
    gap: 10,
  },
  artStage: {
    width: '100%',
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 10,
    gap: 8,
  },
  stageBody: {
    width: '100%',
    minHeight: 104,
    alignItems: 'center',
    justifyContent: 'center',
  },
  illustration: {
    width: '100%',
    height: 112,
    maxWidth: 130,
  },
  stagePreviewWrap: {
    width: '100%',
    gap: 8,
    justifyContent: 'center',
  },
  durationPreviewCard: {
    width: '100%',
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: 11,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 3,
  },
  durationPreviewTargetText: {
    fontSize: 16,
    lineHeight: 22,
  },
  scheduleTimeCards: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  scheduleTimeChip: {
    flex: 1,
    minWidth: 0,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  scheduleTimeValue: {
    lineHeight: 20,
  },
  miniChipCaption: {
    fontSize: 10.5,
    lineHeight: 15,
  },
  miniDaysRow: {
    flexDirection: 'row',
    gap: 3,
    justifyContent: 'center',
  },
  miniDayPill: {
    flex: 1,
    paddingVertical: 5,
    paddingHorizontal: 1,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniDayText: {
    fontSize: 10,
    lineHeight: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  miniStatsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniStatTile: {
    flex: 1,
    minWidth: 0,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  miniStatNum: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  miniStatLbl: {
    fontSize: 10.5,
    lineHeight: 15,
    textAlign: 'center',
  },
  miniChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 54,
    gap: 4,
    paddingHorizontal: 2,
  },
  miniBarCol: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    gap: 2,
  },
  miniBarTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  miniBarFill: {
    width: '100%',
    borderRadius: 4,
    minHeight: 6,
  },
  miniBarDayLbl: {
    fontSize: 9.5,
    lineHeight: 15,
    textAlign: 'center',
  },
  floatingBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    flexShrink: 0,
  },
  floatingBadgeText: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  copyWrap: {
    gap: 4,
    paddingHorizontal: 2,
  },
  slideTitle: {
    fontSize: 17,
    lineHeight: 25,
    fontWeight: '800',
  },
  slideDesc: {
    fontSize: 12.5,
    lineHeight: 19.5,
  },
  bentoBox: {
    marginTop: 'auto',
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  rhythmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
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
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rhythmMetaText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  summaryLine: {
    fontSize: 11.5,
    lineHeight: 17,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  rhythmChip: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 5,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  rhythmChipRatio: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  rhythmChipText: {
    fontSize: 10.5,
    lineHeight: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  infoPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: Radius.md,
  },
  infoPillText: {
    flex: 1,
    minWidth: 0,
    fontSize: 11.5,
    lineHeight: 17,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 6,
  },
  scheduleGridRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  scheduleGridPill: {
    flexBasis: '47%',
    flexGrow: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  segmentPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 5,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  segmentPillText: {
    fontSize: 11,
    lineHeight: 17,
    fontWeight: '700',
    flexShrink: 1,
  },
  detailCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 8,
    paddingHorizontal: 9,
    borderRadius: Radius.md,
  },
  detailIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  detailTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  detailDesc: {
    fontSize: 11.5,
    lineHeight: 17.5,
  },
  previewAlarmBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
  },
  previewAlarmText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    lineHeight: 20,
    fontWeight: '700',
    flexShrink: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 6,
  },
  compactToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  compactToggleText: {
    fontSize: 11.5,
    lineHeight: 18,
    fontWeight: '700',
    flexShrink: 1,
  },
  permSlideBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 7,
    gap: 6,
  },
  permActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  permRowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  permLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 11.5,
    lineHeight: 17,
  },
  permBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    flexShrink: 0,
  },
  permBadgeText: {
    fontSize: 10.5,
    lineHeight: 16,
    fontWeight: '700',
  },
  permBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.sm,
    flexShrink: 0,
  },
  permBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '700',
  },
  syncIconPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: Spacing.one,
    minHeight: 30,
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
  navButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  prevPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  prevPillText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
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
    lineHeight: 18,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
});
