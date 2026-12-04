import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import { getCardStyle, Radius } from '@/constants/theme';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import type { TimerPhase } from '@/types/focus';
import { formatCountdown } from '@/utils/schedule-calculator';

interface TimerRingProps {
  remainingMs: number;
  progress: number;
  phase: TimerPhase;
  phaseLabel: string;
  subtitleLabel: string;
  selectedProfileLabel?: string;
  isIndividualMode?: boolean;
  onPressProfile?: () => void;
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const RING_SIZE = 256;
const STROKE_WIDTH = 12;
const CENTER = RING_SIZE / 2;
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function TimerRing({
  remainingMs,
  progress,
  phase,
  phaseLabel,
  subtitleLabel,
  selectedProfileLabel,
  isIndividualMode = false,
  onPressProfile,
}: TimerRingProps) {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const cardStyle = getCardStyle(scheme);

  const phasePalette: Record<TimerPhase, { accent: string; soft: string; track: string }> = {
    focusing: { accent: theme.primary, soft: theme.primarySoft, track: theme.primarySoft },
    resting: { accent: theme.success, soft: theme.successSoft, track: theme.successSoft },
    paused: { accent: theme.warning, soft: theme.warningSoft, track: theme.warningSoft },
    awaiting_rest_ack: { accent: theme.coral, soft: theme.coralSoft, track: theme.coralSoft },
    awaiting_focus_ack: { accent: theme.primary, soft: theme.primarySoft, track: theme.primarySoft },
    outside_range: { accent: theme.teal, soft: theme.tealSoft, track: theme.surfaceElevated },
    completed_range: { accent: theme.success, soft: theme.successSoft, track: theme.successSoft },
    inactive: {
      accent: theme.accentPurple,
      soft: theme.accentPurpleSoft,
      track: theme.surfaceElevated,
    },
  };

  const { accent, soft, track } = phasePalette[phase];
  const clamped = Math.min(1, Math.max(0, progress));
  const clampedPct = Math.round(clamped * 100);

  const animatedProgress = useSharedValue(clamped);

  useEffect(() => {
    animatedProgress.value = withTiming(clamped, {
      duration: 450,
      easing: Easing.out(Easing.cubic),
    });
  }, [animatedProgress, clamped]);

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - animatedProgress.value),
  }));

  return (
    <View style={[styles.outerCard, cardStyle]}>
      <View style={styles.svgContainer}>
        <Svg width={RING_SIZE} height={RING_SIZE} viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}>
          <Circle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            stroke={track}
            strokeWidth={STROKE_WIDTH}
            fill="none"
          />
          <AnimatedCircle
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            stroke={accent}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
            animatedProps={animatedCircleProps}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            fill="none"
          />
        </Svg>

        <View style={styles.ringCenter} pointerEvents="box-none">
          <View style={[styles.badge, { backgroundColor: soft }]} pointerEvents="none">
            <View style={[styles.badgeDot, { backgroundColor: accent }]} />
            <ThemedText
              style={[styles.badgeText, { color: accent }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}>
              {phaseLabel}
            </ThemedText>
          </View>

          <ThemedText
            style={styles.countdownText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}>
            {formatCountdown(remainingMs)}
          </ThemedText>

          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={styles.subtitle}
            numberOfLines={2}
            adjustsFontSizeToFit
            minimumFontScale={0.82}>
            {subtitleLabel}
          </ThemedText>

          {selectedProfileLabel ? (
            <Pressable
              onPress={onPressProfile}
              disabled={!onPressProfile}
              accessibilityRole={onPressProfile ? 'button' : undefined}
              accessibilityLabel={selectedProfileLabel}
              hitSlop={6}
              style={({ pressed }) => [
                styles.profilePill,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                },
                pressed && onPressProfile && styles.pressed,
              ]}>
              <SymbolView
                name={
                  isIndividualMode
                    ? { ios: 'timer', android: 'timer', web: 'timer' }
                    : { ios: 'person.fill', android: 'person', web: 'person' }
                }
                size={11}
                tintColor={accent}
              />
              <ThemedText
                style={[styles.profilePillText, { color: theme.text }]}
                numberOfLines={1}>
                {selectedProfileLabel}
              </ThemedText>
              {onPressProfile && (
                <SymbolView
                  name={{
                    ios: 'chevron.up',
                    android: 'keyboard_arrow_up',
                    web: 'keyboard_arrow_up',
                  }}
                  size={11}
                  tintColor={theme.textSecondary}
                />
              )}
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.progressWrap}>
        <View style={[styles.progressTrack, { backgroundColor: track }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${clampedPct}%`, backgroundColor: accent },
            ]}
          />
        </View>
        <ThemedText type="smallBold" style={[styles.pctText, { color: accent }]} numberOfLines={1}>
          {clampedPct}%
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerCard: {
    width: '100%',
    borderRadius: Radius.xl,
    paddingVertical: 22,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 18,
  },
  svgContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringCenter: {
    position: 'absolute',
    width: RING_SIZE - STROKE_WIDTH * 4,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '94%',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  badgeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    flexShrink: 0,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  countdownText: {
    fontSize: 44,
    lineHeight: 50,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  subtitle: {
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '86%',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
    marginTop: 2,
  },
  profilePillText: {
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '600',
    flexShrink: 1,
  },
  pressed: {
    opacity: 0.72,
  },
  progressWrap: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  pctText: {
    minWidth: 38,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
