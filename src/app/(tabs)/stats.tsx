import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
import {
  clearAllSessionLogs,
  getAllTimeTotals,
  getDailyStatsLastNDays,
  getRecentSessionLogs,
} from '@/services/storage-service';
import type { DailyStatsSummary, FocusSessionLog } from '@/types/focus';
import { formatClockTime } from '@/utils/schedule-calculator';

export default function StatsScreen() {
  const safeInsets = useSafeAreaInsets();
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const cardStyle = getCardStyle(scheme);
  const { settings, t, statsRevision, markSessionsCleared } = useFocus();
  const [focusRefreshTick, setFocusRefreshTick] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocusRefreshTick((v) => v + 1);
    }, [])
  );

  const [daily, setDaily] = useState<DailyStatsSummary[]>([]);
  const [recentLogs, setRecentLogs] = useState<FocusSessionLog[]>([]);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [totals, setTotals] = useState({
    totalMinutes: 0,
    totalCycles: 0,
    currentStreakDays: 0,
  });

  useEffect(() => {
    let active = true;
    (async () => {
      const [daysData, logsData, allTimeData] = await Promise.all([
        getDailyStatsLastNDays(7),
        getRecentSessionLogs(25),
        getAllTimeTotals(),
      ]);
      if (!active) return;
      setDaily(daysData);
      setRecentLogs(logsData);
      setTotals(allTimeData);
      if (daysData.length > 0) {
        setSelectedDayKey((prev) =>
          prev && daysData.some((d) => d.dateKey === prev)
            ? prev
            : daysData[daysData.length - 1].dateKey
        );
      }
    })();
    return () => {
      active = false;
    };
  }, [focusRefreshTick, statsRevision]);

  const topPadding = Platform.OS === 'web' ? Spacing.six + 24 : safeInsets.top + Spacing.two;
  const bottomPadding = safeInsets.bottom + BottomTabInset + Spacing.four;

  const todayMinutes = daily.length > 0 ? daily[daily.length - 1].totalFocusMinutes : 0;
  const weekMinutes = daily.reduce((acc, d) => acc + d.totalFocusMinutes, 0);
  const maxDayMinutes = Math.max(60, ...daily.map((d) => d.totalFocusMinutes));
  const selectedDay = daily.find((d) => d.dateKey === selectedDayKey) ?? daily[daily.length - 1];

  const handleClear = () => {
    Alert.alert(t.stats.clearHistory, t.stats.clearConfirmBody, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.common.ok,
        style: 'destructive',
        onPress: async () => {
          await clearAllSessionLogs();
          await markSessionsCleared();
        },
      },
    ]);
  };

  return (
    <ThemedView style={styles.root}>
      <ScrollView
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
              minimumFontScale={0.78}>
              {t.stats.title}
            </ThemedText>
            <View style={styles.headerActions}>
              {recentLogs.length > 0 && (
                <Pressable
                  onPress={handleClear}
                  style={[styles.clearChip, { backgroundColor: theme.dangerSoft }]}>
                  <ThemedText
                    style={{ color: theme.danger, fontWeight: '700', fontSize: 12 }}
                    numberOfLines={1}>
                    {t.stats.clearHistory}
                  </ThemedText>
                </Pressable>
              )}
            </View>
          </View>

          {/* 4 Bento Summary Cards */}
          <View style={styles.grid}>
            <View style={[styles.statCard, cardStyle]}>
              <View style={[styles.statIcon, { backgroundColor: theme.primarySoft }]}>
                <SymbolView
                  name={{ ios: 'sun.max.fill', android: 'wb_sunny', web: 'wb_sunny' }}
                  size={15}
                  tintColor={theme.primary}
                />
              </View>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.stats.todayFocus}
              </ThemedText>
              <ThemedText
                type="subtitle"
                style={[styles.kpiValue, { color: theme.primary }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}>
                {formatCompactDurationText(todayMinutes, settings.language)}
              </ThemedText>
            </View>

            <View style={[styles.statCard, cardStyle]}>
              <View style={[styles.statIcon, { backgroundColor: theme.accentPurpleSoft }]}>
                <SymbolView
                  name={{ ios: 'calendar', android: 'calendar_today', web: 'calendar_today' }}
                  size={15}
                  tintColor={theme.accentPurple}
                />
              </View>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.stats.weekFocus}
              </ThemedText>
              <ThemedText
                type="subtitle"
                style={[styles.kpiValue, { color: theme.accentPurple }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}>
                {formatCompactDurationText(weekMinutes, settings.language)}
              </ThemedText>
            </View>

            <View style={[styles.statCard, cardStyle]}>
              <View style={[styles.statIcon, { backgroundColor: theme.successSoft }]}>
                <SymbolView
                  name={{ ios: 'repeat', android: 'repeat', web: 'repeat' }}
                  size={15}
                  tintColor={theme.success}
                />
              </View>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.stats.totalCycles}
              </ThemedText>
              <ThemedText
                type="subtitle"
                style={[styles.kpiValue, { color: theme.success }]}
                numberOfLines={1}>
                {totals.totalCycles}
              </ThemedText>
            </View>

            <View style={[styles.statCard, cardStyle]}>
              <View style={[styles.statIcon, { backgroundColor: theme.coralSoft }]}>
                <SymbolView
                  name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }}
                  size={15}
                  tintColor={theme.coral}
                />
              </View>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {t.stats.streak}
              </ThemedText>
              <ThemedText
                type="subtitle"
                style={[styles.kpiValue, { color: theme.coral }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}>
                {totals.currentStreakDays} {t.stats.daysUnit}
              </ThemedText>
            </View>
          </View>

          {/* Interactive 7-Day Bar Chart */}
          <View style={[styles.card, cardStyle]}>
            <View style={styles.chartHeader}>
              <ThemedText
                type="smallBold"
                style={styles.chartTitle}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}>
                {t.stats.last7Days}
              </ThemedText>
              {selectedDay && (
                <View style={[styles.selectedDayPill, { backgroundColor: theme.primarySoft }]}>
                  <ThemedText
                    style={[styles.selectedDayText, { color: theme.primary }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}>
                    {selectedDay.dateKey.slice(5)} ·{' '}
                    {formatCompactDurationText(selectedDay.totalFocusMinutes, settings.language)} ·{' '}
                    {selectedDay.cyclesCount} {t.stats.cyclesWord}
                  </ThemedText>
                </View>
              )}
            </View>

            <View style={styles.chartRow}>
              {daily.map((day) => {
                const heightPct = Math.max(
                  8,
                  Math.round((day.totalFocusMinutes / maxDayMinutes) * 100)
                );
                const shortLabel = day.dateKey.slice(5);
                const isSelected = selectedDay?.dateKey === day.dateKey;
                const barColor =
                  day.totalFocusMinutes > 0
                    ? isSelected
                      ? theme.primary
                      : theme.teal + 'B8'
                    : theme.surfaceElevated;
                return (
                  <Pressable
                    key={day.dateKey}
                    onPress={() => setSelectedDayKey(day.dateKey)}
                    style={styles.barCol}>
                    <ThemedText
                      style={styles.barValue}
                      themeColor="textSecondary"
                      numberOfLines={1}>
                      {day.totalFocusMinutes > 0 ? `${day.totalFocusMinutes}m` : ''}
                    </ThemedText>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${heightPct}%`,
                            backgroundColor: barColor,
                          },
                        ]}
                      />
                    </View>
                    <ThemedText
                      style={[
                        styles.barLabel,
                        isSelected && { color: theme.primary, fontWeight: '700' },
                      ]}
                      themeColor={isSelected ? undefined : 'textSecondary'}
                      numberOfLines={1}>
                      {shortLabel}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Recent Logs */}
          <View style={[styles.card, cardStyle]}>
            <ThemedText type="smallBold">{t.stats.recentSessions}</ThemedText>
            {recentLogs.length === 0 ? (
              <View style={[styles.emptyBox, { backgroundColor: theme.surfaceElevated }]}>
                <SymbolView
                  name={{ ios: 'chart.bar.xaxis', android: 'bar_chart', web: 'bar_chart' }}
                  size={24}
                  tintColor={theme.textMuted}
                />
                <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                  {t.stats.emptyHistory}
                </ThemedText>
              </View>
            ) : (
              <View style={styles.logsList}>
                {recentLogs.map((log) => (
                  <View
                    key={log.id}
                    style={[
                      styles.logRow,
                      { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                    ]}>
                    <View style={styles.logLeft}>
                      <ThemedText type="smallBold" numberOfLines={1}>
                        {log.profileName}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                        {log.dateKey} · {formatClockTime(log.completedAt)}
                      </ThemedText>
                    </View>
                    <View style={[styles.durationPill, { backgroundColor: theme.primarySoft }]}>
                      <ThemedText
                        style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}
                        numberOfLines={1}>
                        +{formatCompactDurationText(log.focusMinutes, settings.language)}
                      </ThemedText>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 8,
  },
  clearChip: {
    flexShrink: 0,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  statCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: Radius.lg,
    padding: 16,
    gap: 5,
  },
  statIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  kpiValue: {
    fontSize: 21,
    lineHeight: 30,
    fontWeight: '800',
  },
  card: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  chartTitle: {
    flexShrink: 1,
  },
  selectedDayPill: {
    flexShrink: 0,
    maxWidth: '72%',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  selectedDayText: {
    fontSize: 11,
    fontWeight: '700',
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 150,
    gap: 6,
    paddingTop: 8,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    gap: 4,
  },
  barValue: {
    fontSize: 10,
  },
  barTrack: {
    width: '100%',
    maxWidth: 30,
    flex: 1,
    justifyContent: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderRadius: 8,
  },
  barLabel: {
    fontSize: 11,
  },
  emptyBox: {
    borderRadius: Radius.md,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    textAlign: 'center',
  },
  logsList: {
    gap: 8,
  },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 8,
  },
  logLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  durationPill: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
});
