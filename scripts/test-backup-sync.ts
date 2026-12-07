import type { CloudSyncPayloadV1 } from '../src/types/auth';
import type { AppSettings, FocusProfile, FocusSessionLog } from '../src/types/focus';
import {
  BackupValidationError,
  computeImportedData,
  createBackupBundle,
  mergeCloudSyncData,
  parseAndValidateBackup,
  serializeBackupBundle,
} from '../src/utils/backup-sync-utils';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(
      `Assertion failed (${message}): expected ${String(expected)}, got ${String(actual)}`
    );
  }
}

function runTests(): void {
  const defaultSettings: AppSettings = {
    language: 'en',
    themeMode: 'system',
    autoContinue: true,
    soundEnabled: true,
    voiceEnabled: true,
    vibrationEnabled: true,
  };

  const baseProfile: FocusProfile = {
    id: 'office-focus',
    name: 'Office Focus',
    startMinuteOfDay: 600,
    endMinuteOfDay: 1020,
    focusMinutes: 60,
    restMinutes: 5,
    activeDays: [0, 1, 2, 3, 4],
    isActive: true,
    updatedAt: 1000,
  };

  const extraProfile: FocusProfile = {
    id: 'deep-work',
    name: 'Deep Work',
    scheduleType: 'duration',
    totalDurationMinutes: 300,
    startMinuteOfDay: 1140,
    endMinuteOfDay: 1320,
    focusMinutes: 45,
    restMinutes: 5,
    activeDays: [1, 2, 3, 4, 5],
    isActive: false,
    updatedAt: 2000,
  };

  const sessionA: FocusSessionLog = {
    id: 's-1',
    dateKey: '2026-12-03',
    profileId: 'office-focus',
    profileName: 'Office Focus',
    focusMinutes: 60,
    completedAt: 1796290000000,
  };

  const sessionB: FocusSessionLog = {
    id: 's-2',
    dateKey: '2026-12-03',
    profileId: 'deep-work',
    profileName: 'Deep Work',
    focusMinutes: 45,
    completedAt: 1796295000000,
  };

  // 1. Create, serialize, and validate backup bundle
  const bundle = createBackupBundle({
    settings: { ...defaultSettings, themeMode: 'dark' },
    profiles: [baseProfile, extraProfile],
    sessions: [sessionA, sessionB],
    exportedAt: 1796296000000,
  });
  const json = serializeBackupBundle(bundle);
  const parsed = parseAndValidateBackup(json);

  assertEqual(parsed.app, 'help-myself', 'Backup app identifier');
  assertEqual(parsed.schemaVersion, 1, 'Backup schema version');
  assertEqual(parsed.settings.themeMode, 'dark', 'Backup preserves themeMode');
  assertEqual(parsed.settings.language, 'en', 'Backup preserves English language');
  assertEqual(parsed.profiles.length, 2, 'Backup preserves 2 profiles');
  const parsedDuration = parsed.profiles.find((p) => p.id === 'deep-work');
  assertEqual(parsedDuration?.scheduleType, 'duration', 'Backup preserves duration scheduleType');
  assertEqual(parsedDuration?.totalDurationMinutes, 300, 'Backup preserves totalDurationMinutes');
  assertEqual(parsed.sessions.length, 2, 'Backup preserves 2 sessions');

  // 2. Reject invalid JSON / foreign app / bad version / empty profiles
  let threwInvalidJson = false;
  try {
    parseAndValidateBackup('{not json');
  } catch (e) {
    threwInvalidJson = e instanceof BackupValidationError;
  }
  assert(threwInvalidJson, 'Malformed JSON should throw BackupValidationError');

  let threwForeignApp = false;
  try {
    parseAndValidateBackup(
      JSON.stringify({
        schemaVersion: 1,
        app: 'other-app',
        settings: defaultSettings,
        profiles: [baseProfile],
        sessions: [],
      })
    );
  } catch (e) {
    threwForeignApp = e instanceof BackupValidationError;
  }
  assert(threwForeignApp, 'Foreign app backup should throw BackupValidationError');

  let threwEmptyProfiles = false;
  try {
    parseAndValidateBackup(
      JSON.stringify({
        schemaVersion: 1,
        app: 'help-myself',
        settings: defaultSettings,
        profiles: [],
        sessions: [],
      })
    );
  } catch (e) {
    threwEmptyProfiles = e instanceof BackupValidationError;
  }
  assert(threwEmptyProfiles, 'Backup without profiles should throw BackupValidationError');

  // 3. Merge vs Replace import logic
  const mergedImport = computeImportedData(
    {
      settings: defaultSettings,
      profiles: [baseProfile],
      sessions: [sessionA],
    },
    parsed,
    'merge'
  );
  assertEqual(mergedImport.profiles.length, 2, 'Merge import adds new profile');
  assertEqual(mergedImport.sessions.length, 2, 'Merge import deduplicates matching session');
  assertEqual(mergedImport.settings.themeMode, 'system', 'Merge import keeps local settings');

  const replacedImport = computeImportedData(
    {
      settings: defaultSettings,
      profiles: [baseProfile],
      sessions: [sessionA],
    },
    parsed,
    'replace'
  );
  assertEqual(replacedImport.settings.themeMode, 'dark', 'Replace import applies backup settings');

  // 4. Cloud sync merge with deleted profile tombstone & session union
  const remotePayload: CloudSyncPayloadV1 = {
    schemaVersion: 1,
    app: 'help-myself',
    updatedAt: 5000,
    deviceLabel: 'Pixel',
    settings: { ...defaultSettings, language: 'bn', themeMode: 'dark' },
    profiles: [baseProfile, extraProfile],
    deletedProfileIds: {},
    sessions: [sessionB],
  };

  const mergedCloud = mergeCloudSyncData(
    {
      updatedAt: 4000,
      settings: defaultSettings,
      profiles: [baseProfile],
      deletedProfileIds: { 'deep-work': 3000 },
      sessions: [sessionA],
    },
    remotePayload
  );
  assertEqual(mergedCloud.profiles.length, 1, 'Tombstone prevents deleted profile resurrection');
  assertEqual(mergedCloud.sessions.length, 2, 'Cloud merge unions sessions losslessly');
  assertEqual(mergedCloud.settings.language, 'bn', 'Newer remote settings win');

  // 5. Cleared history timestamp prevents old sessions from resurrecting on sync
  const clearedMerge = mergeCloudSyncData(
    {
      updatedAt: 6000,
      settings: defaultSettings,
      profiles: [baseProfile],
      deletedProfileIds: {},
      sessionsClearedAt: 1796296000000,
      sessions: [],
    },
    remotePayload
  );
  assertEqual(clearedMerge.sessions.length, 0, 'Cleared history timestamp filters older remote sessions');

  console.log('All backup & sync assertions passed!');
}

runTests();
