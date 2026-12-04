import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { BackupBundleV1 } from '@/types/auth';
import {
  parseAndValidateBackup,
  serializeBackupBundle,
} from '@/utils/backup-sync-utils';

export function buildBackupFileName(timestampMs: number = Date.now()): string {
  const d = new Date(timestampMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');
  return `help-myself-backup-${year}-${month}-${day}-${hours}${minutes}${seconds}.json`;
}

function triggerWebJsonDownload(json: string, fileName: string): void {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') {
    throw new Error('Browser download API is unavailable.');
  }
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function isPickerCancelledError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return msg.includes('cancelled') || msg.includes('canceled');
}

function resolveUniqueFileNameForIos(directory: Directory, baseFileName: string): string {
  const existing = new File(directory, baseFileName);
  if (!existing.exists) {
    return baseFileName;
  }
  const stem = baseFileName.replace(/\.json$/i, '');
  for (let i = 1; i <= 99; i++) {
    const candidate = `${stem}-${i}.json`;
    if (!new File(directory, candidate).exists) {
      return candidate;
    }
  }
  return `${stem}-${Date.now()}.json`;
}

/**
 * Lets the user choose a local device folder (via SAF on Android or Files on iOS)
 * and writes the backup JSON directly there. Returns null if the user cancelled.
 */
export async function saveBackupToLocalDirectory(
  bundle: BackupBundleV1
): Promise<{ fileName: string } | null> {
  const fileName = buildBackupFileName(bundle.exportedAt);
  const json = serializeBackupBundle(bundle);

  if (Platform.OS === 'web') {
    triggerWebJsonDownload(json, fileName);
    return { fileName };
  }

  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch (err) {
    if (isPickerCancelledError(err)) {
      return null;
    }
    throw err;
  }

  const targetName =
    Platform.OS === 'ios' ? resolveUniqueFileNameForIos(directory, fileName) : fileName;
  const createdFile = directory.createFile(targetName, 'application/json');
  await createdFile.write(json);

  const resolvedName =
    createdFile.name && createdFile.name.endsWith('.json') && !createdFile.name.includes(':')
      ? createdFile.name
      : targetName;

  return { fileName: resolvedName };
}

/**
 * Writes the backup JSON to temporary cache and opens the OS Share Sheet
 * (useful for sending to Google Drive, messaging apps, email, or iOS Files).
 */
export async function shareBackupFile(
  bundle: BackupBundleV1,
  dialogTitle: string
): Promise<{ fileName: string }> {
  const fileName = buildBackupFileName(bundle.exportedAt);
  const json = serializeBackupBundle(bundle);

  if (Platform.OS === 'web') {
    triggerWebJsonDownload(json, fileName);
    return { fileName };
  }

  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(json);

  const canShare = await Sharing.isAvailableAsync();
  if (!canShare) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle,
    UTI: 'public.json',
  });

  return { fileName };
}

export async function pickAndReadBackupFile(): Promise<{
  bundle: BackupBundleV1;
  fileName: string;
} | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  let rawText = '';

  if (Platform.OS === 'web') {
    if (asset.file) {
      rawText = await asset.file.text();
    } else {
      const response = await fetch(asset.uri);
      rawText = await response.text();
    }
  } else {
    const file = new File(asset.uri);
    rawText = await file.text();
  }

  const bundle = parseAndValidateBackup(rawText);
  return {
    bundle,
    fileName: asset.name || 'backup.json',
  };
}
