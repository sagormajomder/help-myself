import { Stack } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { PRIVACY_POLICY_CONTENT } from '@/constants/privacy-policy';
import { getCardStyle, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import type { AppLanguage } from '@/types/focus';

export default function PrivacyPolicyScreen() {
  const safeInsets = useSafeAreaInsets();
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const cardStyle = getCardStyle(scheme);
  const { settings, t } = useFocus();

  const [policyLang, setPolicyLang] = useState<AppLanguage>(settings.language);
  const doc = PRIVACY_POLICY_CONTENT[policyLang];

  const openExternal = async (url: string) => {
    if (url.startsWith('mailto:') || Platform.OS === 'web') {
      await Linking.openURL(url).catch(() => undefined);
      return;
    }
    await WebBrowser.openBrowserAsync(url, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.AUTOMATIC,
    }).catch(() => undefined);
  };

  return (
    <ThemedView style={styles.root}>
      <Stack.Screen options={{ title: t.privacy.screenTitle }} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: safeInsets.bottom + Spacing.four },
        ]}>
        <View style={styles.inner}>
          {/* Hero & Language Switch */}
          <View style={[styles.heroCard, cardStyle]}>
            <View style={styles.heroTopRow}>
              <View style={[styles.eyebrowPill, { backgroundColor: theme.tealSoft }]}>
                <View style={[styles.eyebrowDot, { backgroundColor: theme.teal }]} />
                <ThemedText style={[styles.eyebrowText, { color: theme.teal }]}>
                  {doc.eyebrow}
                </ThemedText>
              </View>

              <View style={[styles.langSwitch, { backgroundColor: theme.surfaceElevated }]}>
                <Pressable
                  onPress={() => setPolicyLang('bn')}
                  style={[
                    styles.langBtn,
                    policyLang === 'bn' && { backgroundColor: theme.primary },
                  ]}>
                  <ThemedText
                    style={[
                      styles.langBtnText,
                      { color: policyLang === 'bn' ? '#FFFFFF' : theme.textSecondary },
                    ]}>
                    বাংলা
                  </ThemedText>
                </Pressable>
                <Pressable
                  onPress={() => setPolicyLang('en')}
                  style={[
                    styles.langBtn,
                    policyLang === 'en' && { backgroundColor: theme.primary },
                  ]}>
                  <ThemedText
                    style={[
                      styles.langBtnText,
                      { color: policyLang === 'en' ? '#FFFFFF' : theme.textSecondary },
                    ]}>
                    EN
                  </ThemedText>
                </Pressable>
              </View>
            </View>

            <ThemedText type="subtitle" style={styles.heroTitle}>
              {doc.title}
            </ThemedText>

            <View style={[styles.metaBox, { backgroundColor: theme.surfaceElevated }]}>
              <ThemedText type="small" themeColor="textSecondary">
                <ThemedText type="smallBold">{doc.effectiveDateLabel}: </ThemedText>
                {doc.effectiveDateValue}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                <ThemedText type="smallBold">{doc.packageLabel}: </ThemedText>
                <ThemedText type="code">{doc.packageValue}</ThemedText>
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                <ThemedText type="smallBold">{doc.developerLabel}: </ThemedText>
                {doc.developerValue}
              </ThemedText>
              <Pressable onPress={() => void openExternal(`mailto:${doc.contactEmail}`)}>
                <ThemedText type="small" style={{ color: theme.primary, fontWeight: '700' }}>
                  {doc.contactLabel}: {doc.contactEmail}
                </ThemedText>
              </Pressable>
            </View>
          </View>

          {/* All 9 Policy Sections */}
          {doc.sections.map((section) => (
            <View key={section.id} style={[styles.sectionCard, cardStyle]}>
              <ThemedText type="smallBold" style={styles.sectionTitle}>
                {section.title}
              </ThemedText>

              {section.paragraphs?.map((para, pIdx) => (
                <ThemedText key={pIdx} type="small" themeColor="textSecondary" style={styles.bodyText}>
                  {para}
                </ThemedText>
              ))}

              {section.highlight && (
                <View
                  style={[
                    styles.highlightBox,
                    { backgroundColor: theme.primarySoft, borderColor: theme.primary + '38' },
                  ]}>
                  <ThemedText type="small" style={{ color: theme.text, lineHeight: 20 }}>
                    {section.highlight}
                  </ThemedText>
                </View>
              )}

              {section.dataTable && (
                <View style={styles.tableStack}>
                  {section.dataTable.map((row, rIdx) => (
                    <View
                      key={rIdx}
                      style={[
                        styles.tableCard,
                        { backgroundColor: theme.surfaceElevated, borderColor: theme.border },
                      ]}>
                      <ThemedText type="smallBold" style={{ color: theme.text }}>
                        {row.category}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary" style={styles.tableMeta}>
                        {row.whenCollected}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary" style={styles.tableMeta}>
                        {row.whereStored}
                      </ThemedText>
                      <ThemedText type="small" style={{ color: theme.primary, fontSize: 13 }}>
                        {row.purpose}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              )}

              {section.bullets && (
                <View style={styles.listStack}>
                  {section.bullets.map((item, bIdx) => (
                    <View key={bIdx} style={styles.listRow}>
                      <View style={[styles.bulletDot, { backgroundColor: theme.primary }]} />
                      <ThemedText type="small" themeColor="textSecondary" style={styles.listText}>
                        {item}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              )}

              {section.subheadings?.map((sub, sIdx) => (
                <View key={sIdx} style={styles.subBlock}>
                  <ThemedText type="smallBold" style={styles.subTitle}>
                    {sub.title}
                  </ThemedText>
                  {sub.paragraphs?.map((p, idx) => (
                    <ThemedText key={idx} type="small" themeColor="textSecondary" style={styles.bodyText}>
                      {p}
                    </ThemedText>
                  ))}
                  {sub.bullets && (
                    <View style={styles.listStack}>
                      {sub.bullets.map((b, idx) => (
                        <View key={idx} style={styles.listRow}>
                          <View style={[styles.bulletDot, { backgroundColor: theme.teal }]} />
                          <ThemedText type="small" themeColor="textSecondary" style={styles.listText}>
                            {b}
                          </ThemedText>
                        </View>
                      ))}
                    </View>
                  )}
                  {sub.orderedSteps && (
                    <View style={styles.listStack}>
                      {sub.orderedSteps.map((step, idx) => (
                        <View key={idx} style={styles.listRow}>
                          <ThemedText style={[styles.stepNum, { color: theme.primary }]}>
                            {idx + 1}.
                          </ThemedText>
                          <ThemedText type="small" themeColor="textSecondary" style={styles.listText}>
                            {step}
                          </ThemedText>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ))}

              {section.links?.map((linkItem) => (
                <Pressable
                  key={linkItem.url}
                  onPress={() => void openExternal(linkItem.url)}
                  style={({ pressed }) => [
                    styles.linkPill,
                    { backgroundColor: theme.surfaceElevated },
                    pressed && { opacity: 0.75 },
                  ]}>
                  <SymbolView
                    name={{ ios: 'arrow.up.right.square', android: 'open_in_new', web: 'open_in_new' }}
                    size={14}
                    tintColor={theme.primary}
                  />
                  <ThemedText
                    type="smallBold"
                    style={{ color: theme.primary, flex: 1 }}
                    numberOfLines={2}>
                    {linkItem.label}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    gap: 14,
  },
  heroCard: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  eyebrowText: {
    fontSize: 11,
    fontWeight: '700',
  },
  langSwitch: {
    flexDirection: 'row',
    borderRadius: Radius.pill,
    padding: 3,
    gap: 3,
  },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  langBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
  },
  metaBox: {
    borderRadius: Radius.md,
    padding: 12,
    gap: 4,
  },
  sectionCard: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
  },
  bodyText: {
    lineHeight: 20,
  },
  highlightBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
  },
  tableStack: {
    gap: 8,
  },
  tableCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  tableMeta: {
    fontSize: 13,
    lineHeight: 18,
  },
  listStack: {
    gap: 6,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    flexShrink: 0,
  },
  stepNum: {
    fontSize: 13,
    fontWeight: '800',
    minWidth: 16,
  },
  listText: {
    flex: 1,
    lineHeight: 20,
  },
  subBlock: {
    gap: 6,
    marginTop: 4,
  },
  subTitle: {
    fontSize: 14,
  },
  linkPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: Radius.md,
    marginTop: 2,
  },
});
