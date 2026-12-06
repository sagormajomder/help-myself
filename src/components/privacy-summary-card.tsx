import { type Href, router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { getCardStyle, Radius } from '@/constants/theme';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';

export function PrivacySummaryCard() {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const cardStyle = getCardStyle(scheme);
  const { t } = useFocus();

  return (
    <Pressable
      onPress={() => router.push('/privacy' as Href)}
      accessibilityRole="button"
      accessibilityLabel={t.privacy.readFullBtn}
      style={({ pressed }) => [
        styles.card,
        cardStyle,
        pressed && styles.pressed,
      ]}>
      <View style={styles.headerRow}>
        <View style={[styles.iconBox, { backgroundColor: theme.tealSoft }]}>
          <SymbolView
            name={{ ios: 'hand.raised.fill', android: 'privacy_tip', web: 'privacy_tip' }}
            size={17}
            tintColor={theme.teal}
          />
        </View>
        <View style={styles.titleWrap}>
          <ThemedText type="smallBold" numberOfLines={1}>
            {t.privacy.cardTitle}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
            {t.privacy.cardSubtitle}
          </ThemedText>
        </View>
        <SymbolView
          name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
          size={16}
          tintColor={theme.textSecondary}
        />
      </View>

      <View style={[styles.summaryBox, { backgroundColor: theme.surfaceElevated }]}>
        {t.privacy.summaryPoints.map((point) => (
          <View key={point} style={styles.bulletRow}>
            <View style={[styles.dot, { backgroundColor: theme.teal }]} />
            <ThemedText type="small" themeColor="textSecondary" style={styles.bulletText}>
              {point}
            </ThemedText>
          </View>
        ))}
      </View>

      <View style={styles.ctaRow}>
        <ThemedText style={[styles.ctaText, { color: theme.primary }]} numberOfLines={1}>
          {t.privacy.readFullBtn}
        </ThemedText>
        <SymbolView
          name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
          size={14}
          tintColor={theme.primary}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  pressed: {
    opacity: 0.78,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  summaryBox: {
    borderRadius: Radius.md,
    padding: 12,
    gap: 6,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    flexShrink: 0,
  },
  bulletText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
  ctaText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
