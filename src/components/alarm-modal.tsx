import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { getCardStyle, Radius } from '@/constants/theme';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import {
  buildFocusDoneMessage,
  buildIndividualDoneMessage,
  buildRangeDoneMessage,
  buildRestDoneMessage,
  type TranslationStrings,
} from '@/i18n/translations';
import type { AlarmEvent, AppLanguage } from '@/types/focus';

interface AlarmModalProps {
  alarm: AlarmEvent | null;
  language: AppLanguage;
  autoContinue: boolean;
  t: TranslationStrings;
  onStartRest: () => void;
  onStartFocus: () => void;
  onSkipRest: () => void;
  onSnooze5: () => void;
  onDismiss: () => void;
}

export function AlarmModal({
  alarm,
  language,
  autoContinue,
  t,
  onStartRest,
  onStartFocus,
  onSkipRest,
  onSnooze5,
  onDismiss,
}: AlarmModalProps) {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  if (!alarm) return null;

  const cardStyle = getCardStyle(scheme);
  let heading = t.today.alarmModal.focusDoneTitle;
  let body = '';
  let accent: string = theme.primary;
  let softBg: string = theme.primarySoft;

  if (alarm.type === 'range_complete') {
    heading = t.today.alarmModal.rangeDoneTitle;
    body = buildRangeDoneMessage(alarm.cumulativeFocusMinutes, language).body;
    accent = theme.teal;
    softBg = theme.tealSoft;
  } else if (alarm.type === 'individual_complete') {
    heading = t.today.alarmModal.individualDoneTitle;
    body = buildIndividualDoneMessage(alarm.cumulativeFocusMinutes, language).body;
    accent = theme.primary;
    softBg = theme.primarySoft;
  } else if (alarm.type === 'rest_complete') {
    heading = t.today.alarmModal.restDoneTitle;
    body = buildRestDoneMessage(language).body;
    accent = theme.success;
    softBg = theme.successSoft;
  } else {
    heading = t.today.alarmModal.focusDoneTitle;
    body = buildFocusDoneMessage(
      alarm.cumulativeFocusMinutes,
      alarm.restMinutes,
      language
    ).body;
    accent = theme.primary;
    softBg = theme.primarySoft;
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={[styles.backdrop, { backgroundColor: theme.overlay }]}>
        <View style={[styles.card, cardStyle]}>
          <View style={[styles.pill, { backgroundColor: softBg }]}>
            <ThemedText style={[styles.pillText, { color: accent }]} numberOfLines={1}>
              {t.appName}
            </ThemedText>
          </View>

          <ThemedText
            type="subtitle"
            style={styles.heading}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.76}>
            {heading}
          </ThemedText>

          <ThemedText style={styles.body} themeColor="textSecondary">
            {body}
          </ThemedText>

          <View style={styles.actions}>
            {!autoContinue && alarm.type === 'focus_complete' && (
              <>
                {alarm.restMinutes > 0 && (
                  <Pressable
                    style={[styles.primaryBtn, { backgroundColor: theme.success }]}
                    onPress={onStartRest}>
                    <ThemedText
                      style={styles.primaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}>
                      {t.today.actions.startRest}
                    </ThemedText>
                  </Pressable>
                )}
                <View style={styles.row}>
                  <Pressable
                    style={[styles.secondaryBtn, { backgroundColor: theme.surfaceElevated }]}
                    onPress={onSnooze5}>
                    <ThemedText
                      style={styles.secondaryBtnText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.78}>
                      {t.today.actions.snooze5}
                    </ThemedText>
                  </Pressable>
                  {alarm.restMinutes > 0 ? (
                    <Pressable
                      style={[styles.secondaryBtn, { backgroundColor: theme.surfaceElevated }]}
                      onPress={onSkipRest}>
                      <ThemedText
                        style={styles.secondaryBtnText}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}>
                        {t.today.actions.skipRest}
                      </ThemedText>
                    </Pressable>
                  ) : (
                    <Pressable
                      style={[styles.secondaryBtn, { backgroundColor: theme.primary }]}
                      onPress={onStartFocus}>
                      <ThemedText
                        style={[styles.secondaryBtnText, { color: '#FFFFFF' }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.78}>
                        {t.today.actions.startFocus}
                      </ThemedText>
                    </Pressable>
                  )}
                </View>
              </>
            )}

            {!autoContinue && alarm.type === 'rest_complete' && (
              <Pressable
                style={[styles.primaryBtn, { backgroundColor: theme.primary }]}
                onPress={onStartFocus}>
                <ThemedText
                  style={styles.primaryBtnText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}>
                  {t.today.actions.startFocus}
                </ThemedText>
              </Pressable>
            )}

            {(autoContinue ||
              alarm.type === 'range_complete' ||
              alarm.type === 'individual_complete') && (
              <Pressable
                style={[styles.primaryBtn, { backgroundColor: accent }]}
                onPress={onDismiss}>
                <ThemedText
                  style={styles.primaryBtnText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.82}>
                  {t.today.alarmModal.dismiss}
                </ThemedText>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radius.xl,
    padding: 24,
    gap: 14,
    alignItems: 'center',
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heading: {
    textAlign: 'center',
    fontSize: 24,
    lineHeight: 32,
    fontWeight: '800',
  },
  body: {
    textAlign: 'center',
    fontSize: 15,
    lineHeight: 22,
  },
  actions: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  secondaryBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontWeight: '600',
    fontSize: 14,
  },
});
