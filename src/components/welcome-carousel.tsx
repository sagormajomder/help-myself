import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import React, { useEffect, useRef, useState } from 'react';
import {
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

const SLIDE_IMAGES = [
  require('@/assets/images/welcome-focus.png'),
  require('@/assets/images/welcome-alarms.png'),
  require('@/assets/images/welcome-sync.png'),
] as const;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const MINI_RING_SIZE = 54;
const MINI_STROKE = 6;
const MINI_CENTER = MINI_RING_SIZE / 2;
const MINI_RADIUS = (MINI_RING_SIZE - MINI_STROKE) / 2;
const MINI_CIRCUMFERENCE = 2 * Math.PI * MINI_RADIUS;

function triggerTapHaptic() {
  if (Platform.OS !== 'web') {
    void Haptics.selectionAsync().catch(() => undefined);
  }
}

interface WelcomeCarouselProps {
  selectedRhythm: StarterRhythmId;
  onSelectRhythm: (id: StarterRhythmId) => void;
}

export function WelcomeCarousel({ selectedRhythm, onSelectRhythm }: WelcomeCarouselProps) {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const cardStyle = getCardStyle(scheme);
  const { settings, t, updateSettings } = useFocus();

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [pageWidth, setPageWidth] = useState(0);
  const [activeSlide, setActiveSlide] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [selectedSyncFeature, setSelectedSyncFeature] = useState<'sync' | 'backup' | 'guest'>('sync');
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeRhythmOption =
    STARTER_RHYTHMS.find((r) => r.id === selectedRhythm) ?? STARTER_RHYTHMS[2];

  // Focus ratio of the selected cycle (focus / (focus + rest))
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
    triggerTapHaptic();
    setActiveSlide(index);
    if (pageWidth > 0) {
      scrollRef.current?.scrollTo({ x: index * pageWidth, animated: true });
    }
  };

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (pageWidth <= 0) return;
    const nextIdx = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
    const clamped = Math.max(0, Math.min(2, nextIdx));
    if (clamped !== activeSlide) {
      setActiveSlide(clamped);
      triggerTapHaptic();
    }
  };

  const handlePreviewAlarm = async () => {
    triggerTapHaptic();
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
  const stepTitles = [t.auth.stepFocus, t.auth.stepAlarms, t.auth.stepSync];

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
      tint: theme.success,
      soft: theme.successSoft,
    },
    {
      badge: t.auth.slideBadge3,
      title: t.auth.slideTitle3,
      desc: t.auth.slideDesc3,
      tint: theme.accentPurple,
      soft: theme.accentPurpleSoft,
    },
  ];

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const w = Math.floor(e.nativeEvent.layout.width);
        if (w > 0 && w !== pageWidth) {
          setPageWidth(w);
        }
      }}>
      {/* Interactive Step Selector Tabs */}
      <View style={[styles.stepTabsWrap, { backgroundColor: theme.surfaceElevated }]}>
        {stepTitles.map((label, idx) => {
          const selected = activeSlide === idx;
          return (
            <Pressable
              key={label}
              onPress={() => goToSlide(idx)}
              style={({ pressed }) => [
                styles.stepTab,
                selected && { backgroundColor: theme.surface },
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
              <ThemedText
                style={[
                  styles.stepTabLabel,
                  { color: selected ? theme.text : theme.textSecondary },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {/* Swipeable Onboarding Slides */}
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
                {/* Visual Illustration Stage */}
                <View
                  style={[
                    styles.artStage,
                    {
                      backgroundColor: '#F5F3FF',
                      borderColor:
                        scheme === 'dark' ? 'rgba(104, 92, 255, 0.32)' : 'rgba(91, 78, 255, 0.12)',
                    },
                  ]}>
                  <Image
                    source={SLIDE_IMAGES[idx]}
                    style={styles.illustration}
                    contentFit="contain"
                    transition={220}
                  />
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

                {/* Interactive Slide 1: Rhythm Simulator */}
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
                          {t.auth.rhythmLabel}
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
                              triggerTapHaptic();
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
                  </View>
                )}

                {/* Interactive Slide 2: Live Chime & Voice Preview */}
                {idx === 1 && (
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
                          triggerTapHaptic();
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
                          triggerTapHaptic();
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
                  </View>
                )}

                {/* Interactive Slide 3: Sync / Backup / Guest Mode Explorer */}
                {idx === 2 && (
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
                              triggerTapHaptic();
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
          {[0, 1, 2].map((idx) => {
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

        {activeSlide < 2 && (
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
    height: 158,
    borderRadius: Radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  illustration: {
    width: 144,
    height: 144,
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
    fontSize: 19,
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
