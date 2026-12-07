import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { ThemedText } from '@/components/themed-text';
import {
  type StarterRhythmId,
  WelcomeCarousel,
} from '@/components/welcome-carousel';
import { getCardStyle, Radius, Spacing } from '@/constants/theme';
import { useAuthSync } from '@/context/auth-sync-context';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import { stopAlarmSound } from '@/services/sound-service';
import { stopSpeech } from '@/services/speech-service';
import type { AppThemeMode } from '@/types/focus';
import { triggerSelectionHaptic } from '@/utils/haptics';

function GoogleMarkIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </Svg>
  );
}

const THEME_CYCLE: AppThemeMode[] = ['system', 'light', 'dark'];

export function AuthGateOverlay() {
  const safeInsets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const isCompactHeight = windowHeight < 720;
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const {
    ready: focusReady,
    settings,
    t,
    guideVisible,
    closeGuide,
    updateSettings,
    selectStarterProfile,
  } = useFocus();
  const {
    authReady,
    authState,
    authBusy,
    pendingConflict,
    continueAsGuest,
    signInWithGoogleAccount,
    resolveConflict,
    cancelConflict,
  } = useAuthSync();

  const [selectedRhythm, setSelectedRhythm] = useState<StarterRhythmId>('office-focus');
  const [hasPickedStarter, setHasPickedStarter] = useState(false);

  const cardStyle = getCardStyle(scheme);
  const showOnboarding = authReady && focusReady && authState.mode === 'unselected';
  const isGuideOnly = !showOnboarding && authReady && focusReady && guideVisible;
  const showWelcome = showOnboarding || isGuideOnly;

  const stopPreviewAudio = () => {
    stopAlarmSound();
    void stopSpeech();
  };

  const handleCloseGuide = () => {
    triggerSelectionHaptic();
    stopPreviewAudio();
    closeGuide();
  };

  const handleSelectRhythm = (id: StarterRhythmId) => {
    setSelectedRhythm(id);
    setHasPickedStarter(true);
  };

  const handleToggleLanguage = () => {
    triggerSelectionHaptic();
    const nextLang = settings.language === 'bn' ? 'en' : 'bn';
    void updateSettings({ language: nextLang });
  };

  const handleCycleTheme = () => {
    triggerSelectionHaptic();
    const idx = THEME_CYCLE.indexOf(settings.themeMode);
    const nextTheme = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    void updateSettings({ themeMode: nextTheme });
  };

  const handleContinueGoogle = async () => {
    triggerSelectionHaptic();
    stopPreviewAudio();
    const outcome = await signInWithGoogleAccount();
    if (outcome === 'signed_in' && hasPickedStarter) {
      await selectStarterProfile(selectedRhythm);
    }
  };

  const handleContinueGuest = async () => {
    triggerSelectionHaptic();
    stopPreviewAudio();
    await selectStarterProfile(selectedRhythm);
    await continueAsGuest();
  };

  const themeIconName: React.ComponentProps<typeof SymbolView>['name'] =
    settings.themeMode === 'light'
      ? { ios: 'sun.max.fill', android: 'light_mode', web: 'light_mode' }
      : settings.themeMode === 'dark'
        ? { ios: 'moon.fill', android: 'dark_mode', web: 'dark_mode' }
        : { ios: 'circle.lefthalf.filled', android: 'contrast', web: 'contrast' };

  return (
    <>
      {showWelcome && (
        <Modal
          visible
          animationType="fade"
          presentationStyle="fullScreen"
          onRequestClose={isGuideOnly ? handleCloseGuide : undefined}>
          <View
            style={[
              styles.container,
              {
                backgroundColor: theme.background,
                paddingTop:
                  Math.max(safeInsets.top, isCompactHeight ? Spacing.one : Spacing.two) +
                  Spacing.one,
                paddingBottom:
                  Math.max(safeInsets.bottom, isCompactHeight ? Spacing.one : Spacing.two) +
                  Spacing.one,
              },
            ]}>
            <View style={[styles.inner, isCompactHeight && styles.innerCompact]}>
              {/* Top Interactive Preference Bar */}
                <View style={styles.topBar}>
                  <View style={styles.brandRow}>
                    <View style={[styles.brandBadge, { backgroundColor: theme.primary }]}>
                      <Image
                        source={require('@/assets/images/brand-mark.webp')}
                        style={styles.brandMark}
                        contentFit="contain"
                      />
                    </View>
                    <ThemedText style={styles.brandName} numberOfLines={1}>
                      {t.appName}
                    </ThemedText>
                  </View>

                  <View style={styles.quickPrefsRow}>
                    <Pressable
                      onPress={handleToggleLanguage}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.prefPill,
                        cardStyle,
                        pressed && styles.pressed,
                      ]}>
                      <SymbolView
                        name={{ ios: 'globe', android: 'translate', web: 'translate' }}
                        size={14}
                        tintColor={theme.primary}
                      />
                      <ThemedText style={[styles.prefPillText, { color: theme.text }]}>
                        {settings.language === 'bn' ? 'বাংলা' : 'EN'}
                      </ThemedText>
                    </Pressable>

                    <Pressable
                      onPress={handleCycleTheme}
                      accessibilityRole="button"
                      style={({ pressed }) => [
                        styles.prefPill,
                        cardStyle,
                        pressed && styles.pressed,
                      ]}>
                      <SymbolView name={themeIconName} size={14} tintColor={theme.accentPurple} />
                      <ThemedText style={[styles.prefPillText, { color: theme.text }]}>
                        {t.theme[settings.themeMode]}
                      </ThemedText>
                    </Pressable>
                  </View>
                </View>

                {/* Hero Title & Subtitle */}
                <View style={styles.heroWrap}>
                  <ThemedText
                    type="subtitle"
                    style={styles.title}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.78}>
                    {isGuideOnly ? t.auth.guideTitle : t.auth.welcomeTitle}
                  </ThemedText>
                  <ThemedText
                    themeColor="textSecondary"
                    style={styles.subtitle}>
                    {t.auth.welcomeSubtitle}
                  </ThemedText>
                </View>

                {/* Interactive Onboarding / App Guide Carousel */}
                <View style={styles.carouselWrap}>
                  <WelcomeCarousel
                    selectedRhythm={selectedRhythm}
                    onSelectRhythm={handleSelectRhythm}
                    mode={isGuideOnly ? 'guide' : 'onboarding'}
                  />
                </View>

                {/* Bottom CTA Dock */}
                {isGuideOnly ? (
                  <View style={styles.actionsWrap}>
                    <Pressable
                      onPress={handleCloseGuide}
                      style={({ pressed }) => [
                        styles.googleBtn,
                        isCompactHeight && styles.ctaBtnCompact,
                        { backgroundColor: theme.primary },
                        pressed && styles.pressed,
                      ]}>
                      <ThemedText style={styles.googleBtnText} numberOfLines={1}>
                        {t.auth.guideCloseBtn}
                      </ThemedText>
                    </Pressable>
                  </View>
                ) : (
                  <View style={[styles.actionsWrap, isCompactHeight && styles.actionsWrapCompact]}>
                  {Platform.OS !== 'web' && (
                    <Pressable
                      disabled={authBusy}
                      onPress={() => void handleContinueGoogle()}
                      style={({ pressed }) => [
                        styles.googleBtn,
                        isCompactHeight && styles.ctaBtnCompact,
                        { backgroundColor: theme.primary },
                        (pressed || authBusy) && styles.pressed,
                      ]}>
                      {authBusy ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <View style={styles.btnInner}>
                          <View style={styles.googleBadge}>
                            <GoogleMarkIcon />
                          </View>
                          <ThemedText
                            style={styles.googleBtnText}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.82}>
                            {t.auth.continueGoogle}
                          </ThemedText>
                        </View>
                      )}
                    </Pressable>
                  )}

                  <Pressable
                    disabled={authBusy}
                    onPress={() => void handleContinueGuest()}
                    style={({ pressed }) => [
                      styles.guestBtn,
                      isCompactHeight && styles.ctaBtnCompact,
                      cardStyle,
                      pressed && styles.pressed,
                    ]}>
                    <View style={styles.btnInner}>
                      <SymbolView
                        name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                        size={17}
                        tintColor={theme.primary}
                      />
                      <ThemedText
                        style={[styles.guestBtnText, { color: theme.text }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.82}>
                        {t.auth.continueGuest}
                      </ThemedText>
                    </View>
                  </Pressable>

                  <ThemedText
                    type="small"
                    themeColor="textSecondary"
                    style={styles.guestNote}>
                    {t.auth.guestNote}
                  </ThemedText>
                </View>
                )}
            </View>
          </View>
        </Modal>
      )}

      {/* Conflict Resolution Modal when Guest + Cloud data both exist */}
      <Modal
        visible={Boolean(pendingConflict)}
        transparent
        animationType="fade"
        onRequestClose={() => void cancelConflict()}>
        <View style={[styles.conflictOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.conflictCard, cardStyle]}>
            <View style={[styles.conflictIcon, { backgroundColor: theme.primarySoft }]}>
              <SymbolView
                name={{ ios: 'arrow.triangle.2.circlepath', android: 'sync', web: 'sync' }}
                size={24}
                tintColor={theme.primary}
              />
            </View>
            <ThemedText
              type="smallBold"
              style={styles.conflictTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.82}>
              {t.auth.conflictTitle}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.conflictBody}>
              {t.auth.conflictBody}
            </ThemedText>

            <View style={styles.conflictActions}>
              <Pressable
                disabled={authBusy}
                onPress={() => void resolveConflict('merge')}
                style={({ pressed }) => [
                  styles.conflictPrimaryBtn,
                  { backgroundColor: theme.primary },
                  (pressed || authBusy) && styles.pressed,
                ]}>
                {authBusy ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <ThemedText
                    style={styles.conflictPrimaryText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}>
                    {t.auth.mergeBoth}
                  </ThemedText>
                )}
              </Pressable>

              <Pressable
                disabled={authBusy}
                onPress={() => void resolveConflict('restore_cloud')}
                style={({ pressed }) => [
                  styles.conflictSecondaryBtn,
                  { backgroundColor: theme.surfaceElevated },
                  pressed && styles.pressed,
                ]}>
                <ThemedText
                  style={styles.conflictSecondaryText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}>
                  {t.auth.restoreFromGoogle}
                </ThemedText>
              </Pressable>

              <Pressable
                disabled={authBusy}
                onPress={() => void resolveConflict('keep_local')}
                style={({ pressed }) => [
                  styles.conflictSecondaryBtn,
                  { backgroundColor: theme.surfaceElevated },
                  pressed && styles.pressed,
                ]}>
                <ThemedText
                  style={styles.conflictSecondaryText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}>
                  {t.auth.keepDeviceData}
                </ThemedText>
              </Pressable>

              <Pressable
                disabled={authBusy}
                onPress={() => void cancelConflict()}
                style={styles.conflictCancelBtn}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t.common.cancel}
                </ThemedText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: Spacing.three,
  },
  inner: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: 10,
  },
  innerCompact: {
    gap: 7,
  },
  carouselWrap: {
    flex: 1,
    minHeight: 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flexShrink: 1,
  },
  brandBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMark: {
    width: 24,
    height: 24,
  },
  brandName: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '800',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  quickPrefsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  prefPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  prefPillText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '700',
  },
  heroWrap: {
    gap: 2,
    paddingHorizontal: 2,
  },
  title: {
    fontSize: 22,
    lineHeight: 29,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  actionsWrap: {
    gap: 8,
  },
  actionsWrapCompact: {
    gap: 6,
  },
  ctaBtnCompact: {
    paddingVertical: 10,
  },
  googleBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  googleBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  googleBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    flexShrink: 1,
  },
  guestBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestBtnText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
    flexShrink: 1,
  },
  guestNote: {
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: Spacing.one,
  },
  pressed: {
    opacity: 0.78,
  },
  conflictOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  conflictCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radius.xl,
    padding: 22,
    gap: 12,
    alignItems: 'center',
  },
  conflictIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conflictTitle: {
    fontSize: 18,
    textAlign: 'center',
  },
  conflictBody: {
    textAlign: 'center',
    lineHeight: 20,
  },
  conflictActions: {
    width: '100%',
    gap: 8,
    marginTop: 4,
  },
  conflictPrimaryBtn: {
    paddingVertical: 13,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  conflictPrimaryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  conflictSecondaryBtn: {
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  conflictSecondaryText: {
    fontWeight: '600',
    fontSize: 14,
  },
  conflictCancelBtn: {
    paddingVertical: 8,
    alignItems: 'center',
  },
});
