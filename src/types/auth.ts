import type { AppSettings, FocusProfile, FocusSessionLog } from '@/types/focus';

export type AuthMode = 'unselected' | 'guest' | 'google';

export interface GoogleUserInfo {
  id: string;
  email: string;
  name: string | null;
  photoUrl: string | null;
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface AuthState {
  mode: AuthMode;
  user: GoogleUserInfo | null;
  lastSyncedAt: number | null;
  pendingSync: boolean;
}

export interface CloudSyncPayloadV1 {
  schemaVersion: 1;
  app: 'help-myself';
  updatedAt: number;
  deviceLabel: string;
  settings: AppSettings;
  profiles: FocusProfile[];
  deletedProfileIds?: Record<string, number>;
  sessionsClearedAt?: number;
  sessions: FocusSessionLog[];
}

export interface BackupBundleV1 {
  schemaVersion: 1;
  app: 'help-myself';
  exportedAt: number;
  settings: AppSettings;
  profiles: FocusProfile[];
  sessions: FocusSessionLog[];
}

export type ImportRestoreMode = 'merge' | 'replace';
export type CloudConflictChoice = 'merge' | 'restore_cloud' | 'keep_local';
