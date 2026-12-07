import type {
  BackupBundleV1,
  CloudSyncPayloadV1,
  ImportRestoreMode,
} from '@/types/auth';
import type {
  AppLanguage,
  AppSettings,
  AppThemeMode,
  FocusProfile,
  FocusSessionLog,
} from '@/types/focus';

export const BACKUP_APP_ID = 'help-myself' as const;
export const BACKUP_SCHEMA_VERSION = 1 as const;

const FALLBACK_SETTINGS: AppSettings = {
  language: 'en',
  themeMode: 'system',
  autoContinue: true,
  soundEnabled: true,
  voiceEnabled: true,
  vibrationEnabled: true,
};

export class BackupValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupValidationError';
  }
}

export function sanitizeSettings(raw: unknown, base: AppSettings = FALLBACK_SETTINGS): AppSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...base };
  }
  const obj = raw as Record<string, unknown>;
  const language: AppLanguage =
    obj.language === 'bn' || obj.language === 'en' ? obj.language : base.language;
  const themeMode: AppThemeMode =
    obj.themeMode === 'system' || obj.themeMode === 'light' || obj.themeMode === 'dark'
      ? obj.themeMode
      : base.themeMode;

  return {
    language,
    themeMode,
    autoContinue: typeof obj.autoContinue === 'boolean' ? obj.autoContinue : base.autoContinue,
    soundEnabled: typeof obj.soundEnabled === 'boolean' ? obj.soundEnabled : base.soundEnabled,
    voiceEnabled: typeof obj.voiceEnabled === 'boolean' ? obj.voiceEnabled : base.voiceEnabled,
    vibrationEnabled:
      typeof obj.vibrationEnabled === 'boolean' ? obj.vibrationEnabled : base.vibrationEnabled,
  };
}

export function sanitizeProfile(raw: unknown): FocusProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id.trim()) return null;
  if (typeof obj.name !== 'string' || !obj.name.trim()) return null;

  const start = Number(obj.startMinuteOfDay);
  const end = Number(obj.endMinuteOfDay);
  const focus = Number(obj.focusMinutes);
  const rest = Number(obj.restMinutes);

  if (
    !Number.isInteger(start) ||
    start < 0 ||
    start > 1439 ||
    !Number.isInteger(end) ||
    end < 0 ||
    end > 1439 ||
    !Number.isFinite(focus) ||
    focus < 1 ||
    !Number.isFinite(rest) ||
    rest < 0
  ) {
    return null;
  }

  const rawDays = Array.isArray(obj.activeDays) ? obj.activeDays : [0, 1, 2, 3, 4, 5, 6];
  const validDays = Array.from(
    new Set(
      rawDays
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    )
  ).sort((a, b) => a - b);

  const scheduleType =
    obj.scheduleType === 'duration'
      ? 'duration'
      : obj.scheduleType === 'time_range'
        ? 'time_range'
        : undefined;
  const rawTotalDuration = Number(obj.totalDurationMinutes);
  const totalDurationMinutes =
    scheduleType === 'duration'
      ? Number.isFinite(rawTotalDuration) && rawTotalDuration >= 1
        ? Math.min(1440, Math.round(rawTotalDuration))
        : Math.max(1, Math.min(1440, Math.round(focus)))
      : undefined;

  return {
    id: obj.id.trim(),
    name: obj.name.trim(),
    ...(scheduleType ? { scheduleType } : {}),
    ...(totalDurationMinutes !== undefined ? { totalDurationMinutes } : {}),
    startMinuteOfDay: start,
    endMinuteOfDay: end,
    focusMinutes: Math.round(focus),
    restMinutes: Math.round(rest),
    activeDays: validDays.length > 0 ? validDays : [0, 1, 2, 3, 4, 5, 6],
    isActive: Boolean(obj.isActive),
    ...(typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? { updatedAt: obj.updatedAt }
      : {}),
  };
}

export function sanitizeSessionLog(raw: unknown): FocusSessionLog | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || !obj.id.trim()) return null;
  if (typeof obj.dateKey !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(obj.dateKey)) {
    return null;
  }
  if (typeof obj.profileId !== 'string' || !obj.profileId.trim()) return null;
  if (typeof obj.profileName !== 'string' || !obj.profileName.trim()) return null;

  const focusMinutes = Number(obj.focusMinutes);
  const completedAt = Number(obj.completedAt);
  if (!Number.isFinite(focusMinutes) || focusMinutes <= 0 || !Number.isFinite(completedAt)) {
    return null;
  }

  return {
    id: obj.id.trim(),
    dateKey: obj.dateKey,
    profileId: obj.profileId.trim(),
    profileName: obj.profileName.trim(),
    focusMinutes: Math.round(focusMinutes),
    completedAt,
  };
}

export function ensureSingleActiveProfile(profiles: FocusProfile[]): FocusProfile[] {
  if (profiles.length === 0) return [];
  const firstActiveIdx = profiles.findIndex((p) => p.isActive);
  const targetIdx = firstActiveIdx >= 0 ? firstActiveIdx : 0;
  return profiles.map((p, idx) => ({
    ...p,
    isActive: idx === targetIdx,
  }));
}

export function createBackupBundle(params: {
  settings: AppSettings;
  profiles: FocusProfile[];
  sessions: FocusSessionLog[];
  exportedAt?: number;
}): BackupBundleV1 {
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt: params.exportedAt ?? Date.now(),
    settings: sanitizeSettings(params.settings),
    profiles: ensureSingleActiveProfile(params.profiles),
    sessions: [...params.sessions].sort((a, b) => b.completedAt - a.completedAt),
  };
}

export function serializeBackupBundle(bundle: BackupBundleV1): string {
  return JSON.stringify(bundle, null, 2);
}

export function parseAndValidateBackup(rawJson: string): BackupBundleV1 {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new BackupValidationError('Backup file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new BackupValidationError('Backup root must be a JSON object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== BACKUP_APP_ID) {
    throw new BackupValidationError('Unrecognized backup app identifier.');
  }
  if (obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new BackupValidationError('Unsupported backup schema version.');
  }
  if (!Array.isArray(obj.profiles) || !Array.isArray(obj.sessions)) {
    throw new BackupValidationError('Backup is missing profiles or sessions arrays.');
  }

  const profiles = obj.profiles
    .map(sanitizeProfile)
    .filter((p): p is FocusProfile => p !== null);
  if (profiles.length === 0) {
    throw new BackupValidationError('Backup does not contain any valid focus profiles.');
  }

  const sessionMap = new Map<string, FocusSessionLog>();
  for (const item of obj.sessions) {
    const clean = sanitizeSessionLog(item);
    if (clean && !sessionMap.has(clean.id)) {
      sessionMap.set(clean.id, clean);
    }
  }

  const exportedAt =
    typeof obj.exportedAt === 'number' && Number.isFinite(obj.exportedAt)
      ? obj.exportedAt
      : Date.now();

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    exportedAt,
    settings: sanitizeSettings(obj.settings),
    profiles: ensureSingleActiveProfile(profiles),
    sessions: Array.from(sessionMap.values()).sort((a, b) => b.completedAt - a.completedAt),
  };
}

export function mergeSessionLists(
  first: FocusSessionLog[],
  second: FocusSessionLog[]
): FocusSessionLog[] {
  const map = new Map<string, FocusSessionLog>();
  for (const s of first) {
    map.set(s.id, s);
  }
  for (const s of second) {
    if (!map.has(s.id)) {
      map.set(s.id, s);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.completedAt - a.completedAt);
}

export function computeImportedData(
  local: {
    settings: AppSettings;
    profiles: FocusProfile[];
    sessions: FocusSessionLog[];
  },
  incoming: BackupBundleV1,
  mode: ImportRestoreMode
): {
  settings: AppSettings;
  profiles: FocusProfile[];
  sessions: FocusSessionLog[];
} {
  if (mode === 'replace') {
    return {
      settings: sanitizeSettings(incoming.settings),
      profiles: ensureSingleActiveProfile(incoming.profiles),
      sessions: [...incoming.sessions].sort((a, b) => b.completedAt - a.completedAt),
    };
  }

  // Merge: union sessions by id, merge profiles by id (preferring newer updatedAt when both set)
  const profileMap = new Map<string, FocusProfile>();
  for (const p of local.profiles) {
    profileMap.set(p.id, p);
  }
  for (const inc of incoming.profiles) {
    const existing = profileMap.get(inc.id);
    if (!existing) {
      profileMap.set(inc.id, { ...inc, isActive: false });
    } else if ((inc.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
      profileMap.set(inc.id, { ...inc, isActive: existing.isActive });
    }
  }

  return {
    settings: local.settings,
    profiles: ensureSingleActiveProfile(Array.from(profileMap.values())),
    sessions: mergeSessionLists(local.sessions, incoming.sessions),
  };
}

export function parseCloudSyncPayload(raw: unknown): CloudSyncPayloadV1 | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.app !== BACKUP_APP_ID || obj.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return null;
  }
  if (!Array.isArray(obj.profiles) || !Array.isArray(obj.sessions)) {
    return null;
  }

  const profiles = obj.profiles
    .map(sanitizeProfile)
    .filter((p): p is FocusProfile => p !== null);
  if (profiles.length === 0) return null;

  const sessionMap = new Map<string, FocusSessionLog>();
  for (const item of obj.sessions) {
    const clean = sanitizeSessionLog(item);
    if (clean && !sessionMap.has(clean.id)) {
      sessionMap.set(clean.id, clean);
    }
  }

  const deletedProfileIds: Record<string, number> = {};
  if (obj.deletedProfileIds && typeof obj.deletedProfileIds === 'object') {
    for (const [k, v] of Object.entries(obj.deletedProfileIds as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        deletedProfileIds[k] = v;
      }
    }
  }

  const sessionsClearedAt =
    typeof obj.sessionsClearedAt === 'number' && Number.isFinite(obj.sessionsClearedAt)
      ? obj.sessionsClearedAt
      : 0;

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    app: BACKUP_APP_ID,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0,
    deviceLabel: typeof obj.deviceLabel === 'string' ? obj.deviceLabel : 'Unknown',
    settings: sanitizeSettings(obj.settings),
    profiles: ensureSingleActiveProfile(profiles),
    deletedProfileIds,
    sessionsClearedAt,
    sessions: Array.from(sessionMap.values()).sort((a, b) => b.completedAt - a.completedAt),
  };
}

export function mergeCloudSyncData(
  local: {
    updatedAt: number;
    settings: AppSettings;
    profiles: FocusProfile[];
    deletedProfileIds: Record<string, number>;
    sessionsClearedAt?: number;
    sessions: FocusSessionLog[];
  },
  remote: CloudSyncPayloadV1
): {
  settings: AppSettings;
  profiles: FocusProfile[];
  deletedProfileIds: Record<string, number>;
  sessionsClearedAt: number;
  sessions: FocusSessionLog[];
} {
  const mergedDeleted: Record<string, number> = { ...local.deletedProfileIds };
  for (const [id, ts] of Object.entries(remote.deletedProfileIds ?? {})) {
    mergedDeleted[id] = Math.max(mergedDeleted[id] ?? 0, ts);
  }

  const profileMap = new Map<string, FocusProfile>();
  for (const p of local.profiles) {
    const deletedAt = mergedDeleted[p.id] ?? 0;
    if ((p.updatedAt ?? 0) >= deletedAt) {
      profileMap.set(p.id, p);
    }
  }
  for (const r of remote.profiles) {
    const deletedAt = mergedDeleted[r.id] ?? 0;
    if ((r.updatedAt ?? 0) < deletedAt) {
      continue;
    }
    const existing = profileMap.get(r.id);
    if (!existing || (r.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
      profileMap.set(r.id, r);
    }
  }

  let mergedProfiles = Array.from(profileMap.values());
  if (mergedProfiles.length === 0) {
    // Guarantee at least one profile remains
    mergedProfiles = local.profiles.length > 0 ? local.profiles : remote.profiles;
  }

  const settings =
    remote.updatedAt > local.updatedAt
      ? sanitizeSettings(remote.settings)
      : sanitizeSettings(local.settings);

  const mergedClearedAt = Math.max(local.sessionsClearedAt ?? 0, remote.sessionsClearedAt ?? 0);
  const mergedSessions = mergeSessionLists(local.sessions, remote.sessions).filter(
    (s) => s.completedAt > mergedClearedAt
  );

  return {
    settings,
    profiles: ensureSingleActiveProfile(mergedProfiles),
    deletedProfileIds: mergedDeleted,
    sessionsClearedAt: mergedClearedAt,
    sessions: mergedSessions,
  };
}
