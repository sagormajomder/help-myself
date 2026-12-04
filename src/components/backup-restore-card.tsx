import { SymbolView } from 'expo-symbols';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { getCardStyle, Radius } from '@/constants/theme';
import { useAuthSync } from '@/context/auth-sync-context';
import { useFocus } from '@/context/focus-context';
import { useResolvedColorScheme, useTheme } from '@/hooks/use-theme';
import type { BackupBundleV1, ImportRestoreMode } from '@/types/auth';

export function BackupRestoreCard() {
  const theme = useTheme();
  const scheme = useResolvedColorScheme();
  const { t } = useFocus();
  const { saveBackupToDevice, shareBackup, pickBackupForImport, applyImportedBackup } =
    useAuthSync();

  const [busy, setBusy] = useState<'save' | 'share' | 'import' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [preview, setPreview] = useState<{
    bundle: BackupBundleV1;
    fileName: string;
  } | null>(null);

  const cardStyle = getCardStyle(scheme);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const flashStatus = (msg: string) => {
    if (statusTimerRef.current) {
      clearTimeout(statusTimerRef.current);
    }
    setStatusMessage(msg);
    statusTimerRef.current = setTimeout(() => {
      setStatusMessage(null);
      statusTimerRef.current = null;
    }, 4500);
  };

  const handleSaveToDevice = async () => {
    setBusy('save');
    setStatusMessage(null);
    const saved = await saveBackupToDevice();
    setBusy(null);
    if (saved) {
      flashStatus(t.backup.saveSuccess.replace('{fileName}', saved.fileName));
    }
  };

  const handleShare = async () => {
    setBusy('share');
    setStatusMessage(null);
    const ok = await shareBackup();
    setBusy(null);
    if (ok) {
      flashStatus(t.backup.exportSuccess);
    }
  };

  const handlePickImport = async () => {
    setBusy('import');
    setStatusMessage(null);
    const picked = await pickBackupForImport();
    setBusy(null);
    if (picked) {
      setPreview(picked);
    }
  };

  const handleApplyImport = async (mode: ImportRestoreMode) => {
    if (!preview) return;
    setBusy('import');
    await applyImportedBackup(preview.bundle, mode);
    setBusy(null);
    setPreview(null);
    flashStatus(t.backup.importSuccess);
  };

  const previewSummary = preview
    ? t.backup.previewSummary
        .replace('{profiles}', String(preview.bundle.profiles.length))
        .replace('{sessions}', String(preview.bundle.sessions.length))
        .replace('{date}', new Date(preview.bundle.exportedAt).toLocaleDateString())
    : '';

  return (
    <>
      <View style={[styles.card, cardStyle]}>
        <View style={styles.headerRow}>
          <View style={[styles.iconBox, { backgroundColor: theme.successSoft }]}>
            <SymbolView
              name={{ ios: 'externaldrive.fill', android: 'save_alt', web: 'save_alt' }}
              size={18}
              tintColor={theme.success}
            />
          </View>
          <View style={styles.titleWrap}>
            <ThemedText
              type="smallBold"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}>
              {t.backup.sectionTitle}
            </ThemedText>
          </View>
          <View style={[styles.formatPill, { backgroundColor: theme.surfaceElevated }]}>
            <ThemedText style={[styles.formatText, { color: theme.textSecondary }]} numberOfLines={1}>
              {t.backup.formatBadge}
            </ThemedText>
          </View>
        </View>

        <ThemedText type="small" themeColor="textSecondary">
          {t.backup.sectionDesc}
        </ThemedText>

        <View style={styles.btnRow}>
          <Pressable
            disabled={busy !== null}
            onPress={() => void handleSaveToDevice()}
            style={({ pressed }) => [
              styles.actionBtn,
              { backgroundColor: theme.primarySoft },
              (pressed || busy !== null) && styles.pressed,
            ]}>
            {busy === 'save' ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <View style={styles.btnContent}>
                <SymbolView
                  name={{ ios: 'arrow.down.doc.fill', android: 'download', web: 'download' }}
                  size={15}
                  tintColor={theme.primary}
                />
                <ThemedText
                  style={[styles.actionBtnText, { color: theme.primary }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}>
                  {t.backup.saveToDeviceBtn}
                </ThemedText>
              </View>
            )}
          </Pressable>

          <Pressable
            disabled={busy !== null}
            onPress={() => void handlePickImport()}
            style={({ pressed }) => [
              styles.actionBtn,
              { backgroundColor: theme.surfaceElevated },
              (pressed || busy !== null) && styles.pressed,
            ]}>
            {busy === 'import' && !preview ? (
              <ActivityIndicator size="small" color={theme.text} />
            ) : (
              <View style={styles.btnContent}>
                <SymbolView
                  name={{ ios: 'doc.badge.plus', android: 'upload_file', web: 'upload_file' }}
                  size={15}
                  tintColor={theme.text}
                />
                <ThemedText
                  style={[styles.actionBtnText, { color: theme.text }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.78}>
                  {t.backup.importBtn}
                </ThemedText>
              </View>
            )}
          </Pressable>
        </View>

        {Platform.OS !== 'web' && (
          <Pressable
            disabled={busy !== null}
            onPress={() => void handleShare()}
            style={({ pressed }) => [
              styles.shareBtn,
              { backgroundColor: theme.surfaceElevated },
              (pressed || busy !== null) && styles.pressed,
            ]}>
            {busy === 'share' ? (
              <ActivityIndicator size="small" color={theme.textSecondary} />
            ) : (
              <View style={styles.btnContent}>
                <SymbolView
                  name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
                  size={14}
                  tintColor={theme.textSecondary}
                />
                <ThemedText
                  style={[styles.shareBtnText, { color: theme.textSecondary }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}>
                  {t.backup.shareBtn}
                </ThemedText>
              </View>
            )}
          </Pressable>
        )}

        {statusMessage && (
          <View style={[styles.statusBox, { backgroundColor: theme.successSoft }]}>
            <ThemedText
              style={[styles.statusText, { color: theme.success }]}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.82}>
              {statusMessage}
            </ThemedText>
          </View>
        )}
      </View>

      {/* Restore Preview Modal */}
      <Modal
        visible={Boolean(preview)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreview(null)}>
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalCard, cardStyle]}>
            <View style={[styles.modalIcon, { backgroundColor: theme.primarySoft }]}>
              <SymbolView
                name={{ ios: 'doc.text.fill', android: 'description', web: 'description' }}
                size={22}
                tintColor={theme.primary}
              />
            </View>
            <ThemedText
              type="smallBold"
              style={styles.modalTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}>
              {t.backup.previewTitle}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.modalFile} numberOfLines={1}>
              {preview?.fileName}
            </ThemedText>
            <View style={[styles.summaryBox, { backgroundColor: theme.surfaceElevated }]}>
              <ThemedText type="small" style={styles.summaryText}>
                {previewSummary}
              </ThemedText>
            </View>

            <View style={styles.modalActions}>
              <Pressable
                disabled={busy === 'import'}
                onPress={() => void handleApplyImport('merge')}
                style={({ pressed }) => [
                  styles.modalPrimaryBtn,
                  { backgroundColor: theme.primary },
                  (pressed || busy === 'import') && styles.pressed,
                ]}>
                {busy === 'import' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <ThemedText
                    style={styles.modalPrimaryText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}>
                    {t.backup.mergeOption}
                  </ThemedText>
                )}
              </Pressable>

              <Pressable
                disabled={busy === 'import'}
                onPress={() => void handleApplyImport('replace')}
                style={({ pressed }) => [
                  styles.modalSecondaryBtn,
                  { backgroundColor: theme.dangerSoft },
                  pressed && styles.pressed,
                ]}>
                <ThemedText
                  style={[styles.modalSecondaryText, { color: theme.danger }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}>
                  {t.backup.replaceOption}
                </ThemedText>
              </Pressable>

              <Pressable
                disabled={busy === 'import'}
                onPress={() => setPreview(null)}
                style={styles.modalCancelBtn}>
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
  card: {
    borderRadius: Radius.lg,
    padding: 16,
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  formatPill: {
    flexShrink: 0,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  formatText: {
    fontSize: 11,
    fontWeight: '700',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    flexShrink: 1,
  },
  shareBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareBtnText: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
  },
  statusBox: {
    borderRadius: Radius.sm,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radius.xl,
    padding: 22,
    gap: 10,
    alignItems: 'center',
  },
  modalIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 18,
    textAlign: 'center',
  },
  modalFile: {
    textAlign: 'center',
  },
  summaryBox: {
    width: '100%',
    borderRadius: Radius.md,
    padding: 12,
    alignItems: 'center',
  },
  summaryText: {
    textAlign: 'center',
    fontWeight: '600',
  },
  modalActions: {
    width: '100%',
    gap: 8,
    marginTop: 6,
  },
  modalPrimaryBtn: {
    paddingVertical: 13,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  modalPrimaryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  modalSecondaryBtn: {
    paddingVertical: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  modalSecondaryText: {
    fontWeight: '700',
    fontSize: 14,
  },
  modalCancelBtn: {
    paddingVertical: 8,
    alignItems: 'center',
  },
});
