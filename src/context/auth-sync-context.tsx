import * as Device from 'expo-device';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Alert, AppState, Platform } from 'react-native';

import { useFocus } from '@/context/focus-context';
import {
  pickAndReadBackupFile,
  saveBackupToLocalDirectory,
  shareBackupFile,
} from '@/services/backup-service';
import {
  CloudSyncHttpError,
  deleteAllCloudBackups,
  downloadCloudBackup,
  findCloudBackupFile,
  uploadCloudBackup,
} from '@/services/cloud-sync-service';
import {
  clearGoogleCachedToken,
  getGoogleAccessToken,
  GoogleAuthError,
  isGoogleAuthConfigured,
  preconfigureGoogleAuth,
  restoreGoogleSessionSilently,
  revokeGoogleAccess,
  signInWithGoogle,
  signOutGoogle,
} from '@/services/google-auth-service';
import {
  DEFAULT_AUTH_STATE,
  getAllSessionLogs,
  hasCustomLocalData,
  loadAuthState,
  saveAuthState,
} from '@/services/storage-service';
import type {
  AuthState,
  BackupBundleV1,
  CloudConflictChoice,
  CloudSyncPayloadV1,
  GoogleUserInfo,
  ImportRestoreMode,
  SyncStatus,
} from '@/types/auth';
import {
  BACKUP_APP_ID,
  BACKUP_SCHEMA_VERSION,
  BackupValidationError,
  computeImportedData,
  createBackupBundle,
  mergeCloudSyncData,
} from '@/utils/backup-sync-utils';

export interface PendingCloudConflict {
  user: GoogleUserInfo;
  remotePayload: CloudSyncPayloadV1;
  remoteFileId: string;
}

export type GoogleSignInOutcome = 'signed_in' | 'conflict' | 'cancelled' | 'error';

interface AuthSyncContextValue {
  authReady: boolean;
  authState: AuthState;
  syncStatus: SyncStatus;
  syncError: string | null;
  needsReconnect: boolean;
  authBusy: boolean;
  pendingConflict: PendingCloudConflict | null;
  continueAsGuest: () => Promise<void>;
  signInWithGoogleAccount: () => Promise<GoogleSignInOutcome>;
  reconnectGoogleAccount: () => Promise<GoogleSignInOutcome>;
  resolveConflict: (choice: CloudConflictChoice) => Promise<void>;
  cancelConflict: () => Promise<void>;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteCloudData: () => Promise<boolean>;
  saveBackupToDevice: () => Promise<{ fileName: string } | null>;
  shareBackup: () => Promise<boolean>;
  pickBackupForImport: () => Promise<{ bundle: BackupBundleV1; fileName: string } | null>;
  applyImportedBackup: (bundle: BackupBundleV1, mode: ImportRestoreMode) => Promise<void>;
}

const AuthSyncContext = createContext<AuthSyncContextValue | null>(null);

function getDeviceLabel(): string {
  if (Platform.OS === 'web') return 'Web';
  return Device.modelName || Device.deviceName || Platform.OS;
}

function isNetworkFailure(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === 'TypeError' ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('timed out') ||
    msg.includes('offline')
  );
}

function isAuthInvalidError(err: unknown): boolean {
  if (err instanceof GoogleAuthError && err.code === 'AUTH_REQUIRED') {
    return true;
  }
  return err instanceof CloudSyncHttpError && err.status === 401;
}

export function AuthSyncProvider({ children }: { children: React.ReactNode }) {
  const {
    ready: focusReady,
    settings,
    profiles,
    t,
    localMutationVersion,
    deletedProfileIds,
    sessionsClearedAt,
    settingsUpdatedAt,
    notifyDataMutated,
    applyExternalSnapshot,
  } = useFocus();

  const [authReady, setAuthReady] = useState(false);
  const [authState, setAuthState] = useState<AuthState>(DEFAULT_AUTH_STATE);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [needsReconnect, setNeedsReconnect] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [pendingConflict, setPendingConflict] = useState<PendingCloudConflict | null>(null);

  const remoteFileIdRef = useRef<string | null>(null);
  const syncInFlightRef = useRef(false);
  const signInInFlightRef = useRef(false);
  const deletingCloudRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHandledMutationRef = useRef(0);
  const initialStartupSyncDoneRef = useRef(false);

  const latestRef = useRef({
    authState,
    settings,
    profiles,
    deletedProfileIds,
    sessionsClearedAt,
    settingsUpdatedAt,
    t,
  });

  useEffect(() => {
    latestRef.current = {
      authState,
      settings,
      profiles,
      deletedProfileIds,
      sessionsClearedAt,
      settingsUpdatedAt,
      t,
    };
  }, [authState, deletedProfileIds, profiles, sessionsClearedAt, settings, settingsUpdatedAt, t]);

  const persistAuth = useCallback(async (next: AuthState) => {
    setAuthState(next);
    await saveAuthState(next);
  }, []);

  const withFreshGoogleToken = useCallback(
    async <T,>(fn: (token: string) => Promise<T>): Promise<T> => {
      let token = await getGoogleAccessToken();
      try {
        return await fn(token);
      } catch (err) {
        if (err instanceof CloudSyncHttpError && err.status === 401) {
          await clearGoogleCachedToken(token);
          token = await getGoogleAccessToken();
          return await fn(token);
        }
        throw err;
      }
    },
    []
  );

  const buildLocalPayload = useCallback(async (): Promise<CloudSyncPayloadV1> => {
    const sessions = await getAllSessionLogs();
    const cur = latestRef.current;
    const maxProfileTs = cur.profiles.reduce(
      (max, p) => Math.max(max, p.updatedAt ?? 0),
      0
    );
    const maxDeletedTs = Object.values(cur.deletedProfileIds).reduce(
      (max, ts) => Math.max(max, ts),
      0
    );
    const maxSessionTs = sessions.reduce(
      (max, s) => Math.max(max, s.completedAt),
      0
    );
    const updatedAt = Math.max(
      Date.now(),
      cur.settingsUpdatedAt,
      cur.sessionsClearedAt,
      maxProfileTs,
      maxDeletedTs,
      maxSessionTs
    );

    return {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      app: BACKUP_APP_ID,
      updatedAt,
      deviceLabel: getDeviceLabel(),
      settings: cur.settings,
      profiles: cur.profiles,
      deletedProfileIds: cur.deletedProfileIds,
      sessionsClearedAt: cur.sessionsClearedAt,
      sessions,
    };
  }, []);

  const runCloudSync = useCallback(
    async (options?: { mergeLocal?: boolean; forceUpload?: boolean; silent?: boolean }) => {
      const curAuth = latestRef.current.authState;
      if (
        curAuth.mode !== 'google' ||
        syncInFlightRef.current ||
        signInInFlightRef.current ||
        deletingCloudRef.current ||
        pendingConflict
      ) {
        return;
      }
      if (!isGoogleAuthConfigured()) {
        return;
      }

      syncInFlightRef.current = true;
      setSyncStatus('syncing');
      setSyncError(null);

      try {
        const result = await withFreshGoogleToken(async (token) => {
          const meta = remoteFileIdRef.current
            ? { id: remoteFileIdRef.current }
            : await findCloudBackupFile(token);

          if (meta?.id) {
            remoteFileIdRef.current = meta.id;
          }

          const localPayload = await buildLocalPayload();

          if (!meta || options?.forceUpload) {
            const uploadedId = await uploadCloudBackup(
              token,
              localPayload,
              remoteFileIdRef.current
            );
            remoteFileIdRef.current = uploadedId;
            return { syncedAt: Date.now() };
          }

          const remotePayload = await downloadCloudBackup(token, meta.id);
          if (!remotePayload) {
            const uploadedId = await uploadCloudBackup(token, localPayload, meta.id);
            remoteFileIdRef.current = uploadedId;
            return { syncedAt: Date.now() };
          }

          const hasPending = curAuth.pendingSync || Boolean(options?.mergeLocal);
          if (hasPending) {
            const merged = mergeCloudSyncData(
              {
                updatedAt: localPayload.updatedAt,
                settings: localPayload.settings,
                profiles: localPayload.profiles,
                deletedProfileIds: localPayload.deletedProfileIds ?? {},
                sessionsClearedAt: localPayload.sessionsClearedAt ?? 0,
                sessions: localPayload.sessions,
              },
              remotePayload
            );
            await applyExternalSnapshot({
              settings: merged.settings,
              profiles: merged.profiles,
              sessions: merged.sessions,
              deletedProfileIds: merged.deletedProfileIds,
              sessionsClearedAt: merged.sessionsClearedAt,
              sessionMode: 'replace',
            });
            const uploadPayload: CloudSyncPayloadV1 = {
              schemaVersion: BACKUP_SCHEMA_VERSION,
              app: BACKUP_APP_ID,
              updatedAt: Math.max(localPayload.updatedAt, remotePayload.updatedAt, Date.now()),
              deviceLabel: getDeviceLabel(),
              settings: merged.settings,
              profiles: merged.profiles,
              deletedProfileIds: merged.deletedProfileIds,
              sessionsClearedAt: merged.sessionsClearedAt,
              sessions: merged.sessions,
            };
            const uploadedId = await uploadCloudBackup(token, uploadPayload, meta.id);
            remoteFileIdRef.current = uploadedId;
            return { syncedAt: Date.now() };
          }

          // No pending local changes: pull newer remote changes or merge any new sessions
          if (remotePayload.updatedAt > (curAuth.lastSyncedAt ?? 0)) {
            const merged = mergeCloudSyncData(
              {
                updatedAt: curAuth.lastSyncedAt ?? 0,
                settings: localPayload.settings,
                profiles: localPayload.profiles,
                deletedProfileIds: localPayload.deletedProfileIds ?? {},
                sessionsClearedAt: localPayload.sessionsClearedAt ?? 0,
                sessions: localPayload.sessions,
              },
              remotePayload
            );
            await applyExternalSnapshot({
              settings: merged.settings,
              profiles: merged.profiles,
              sessions: merged.sessions,
              deletedProfileIds: merged.deletedProfileIds,
              sessionsClearedAt: merged.sessionsClearedAt,
              sessionMode: 'replace',
            });
          }
          return { syncedAt: Date.now() };
        });

        if (
          deletingCloudRef.current ||
          signInInFlightRef.current ||
          latestRef.current.authState.mode !== 'google'
        ) {
          setSyncStatus((prev) => (prev === 'syncing' ? 'idle' : prev));
          return;
        }
        setNeedsReconnect(false);
        await persistAuth({
          ...latestRef.current.authState,
          lastSyncedAt: result.syncedAt,
          pendingSync: false,
        });
        setSyncStatus('synced');
      } catch (err) {
        if (
          deletingCloudRef.current ||
          signInInFlightRef.current ||
          latestRef.current.authState.mode !== 'google'
        ) {
          setSyncStatus((prev) => (prev === 'syncing' ? 'idle' : prev));
          return;
        }
        if (isNetworkFailure(err)) {
          setSyncStatus('offline');
        } else {
          const authInvalid = isAuthInvalidError(err);
          if (authInvalid) {
            setNeedsReconnect(true);
          }
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : 'Sync error');
          if (!options?.silent) {
            Alert.alert(
              latestRef.current.t.appName,
              authInvalid
                ? latestRef.current.t.auth.reconnectNeededBody
                : latestRef.current.t.auth.syncStatusError
            );
          }
        }
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [
      applyExternalSnapshot,
      buildLocalPayload,
      pendingConflict,
      persistAuth,
      withFreshGoogleToken,
    ]
  );

  // Initial load of auth state
  useEffect(() => {
    let mounted = true;
    preconfigureGoogleAuth();
    (async () => {
      const loaded = await loadAuthState();
      if (!mounted) return;
      if (loaded.mode === 'google' && isGoogleAuthConfigured()) {
        const silentUser = await restoreGoogleSessionSilently();
        if (!mounted) return;
        const nextState: AuthState = silentUser ? { ...loaded, user: silentUser } : loaded;
        setAuthState(nextState);
        if (silentUser) {
          await saveAuthState(nextState);
        }
        setSyncStatus(nextState.pendingSync ? 'idle' : nextState.lastSyncedAt ? 'synced' : 'idle');
      } else {
        setAuthState(loaded);
      }
      setAuthReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Run initial sync once both FocusProvider & AuthSyncProvider are ready
  useEffect(() => {
    if (!authReady || !focusReady || initialStartupSyncDoneRef.current) return;
    initialStartupSyncDoneRef.current = true;
    if (authState.mode !== 'google') return;
    const timer = setTimeout(() => {
      void runCloudSync({ silent: true });
    }, 0);
    return () => clearTimeout(timer);
  }, [authReady, authState.mode, focusReady, runCloudSync]);

  // Debounced auto-sync when local data mutates while signed in with Google
  useEffect(() => {
    if (!authReady || !focusReady) return;
    if (localMutationVersion === lastHandledMutationRef.current) return;
    lastHandledMutationRef.current = localMutationVersion;

    const curAuth = latestRef.current.authState;
    if (curAuth.mode !== 'google') return;

    const updatedAuth: AuthState = {
      ...curAuth,
      pendingSync: true,
    };
    latestRef.current.authState = updatedAuth;
    setAuthState(updatedAuth);
    void saveAuthState(updatedAuth);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      void runCloudSync({ mergeLocal: true, silent: true });
    }, 2500);
  }, [authReady, authState.mode, focusReady, localMutationVersion, runCloudSync]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  // Foreground sync on AppState active
  useEffect(() => {
    if (!authReady || !focusReady) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && latestRef.current.authState.mode === 'google') {
        const cur = latestRef.current.authState;
        const stale = Date.now() - (cur.lastSyncedAt ?? 0) > 60_000;
        if (cur.pendingSync || stale) {
          void runCloudSync({ silent: true });
        }
      }
    });
    return () => sub.remove();
  }, [authReady, focusReady, runCloudSync]);

  const continueAsGuest = useCallback(async () => {
    setNeedsReconnect(false);
    await persistAuth({
      mode: 'guest',
      user: null,
      lastSyncedAt: null,
      pendingSync: false,
    });
    setSyncStatus('idle');
    setSyncError(null);
  }, [persistAuth]);

  const signInWithGoogleAccount = useCallback(async (): Promise<GoogleSignInOutcome> => {
    const curT = latestRef.current.t;
    if (Platform.OS === 'web') {
      Alert.alert(curT.appName, curT.auth.webUnsupported);
      return 'error';
    }
    if (!isGoogleAuthConfigured()) {
      Alert.alert(curT.auth.configMissingTitle, curT.auth.configMissingBody);
      return 'error';
    }

    if (signInInFlightRef.current || deletingCloudRef.current) {
      return 'cancelled';
    }

    signInInFlightRef.current = true;
    setAuthBusy(true);
    setSyncError(null);
    try {
      const signInRes = await signInWithGoogle();
      if (signInRes.status === 'cancelled') {
        return 'cancelled';
      }

      const user = signInRes.user;
      const previousAuth = latestRef.current.authState;
      const isSameGoogleAccount =
        previousAuth.mode === 'google' &&
        previousAuth.user !== null &&
        (previousAuth.user.id === user.id ||
          previousAuth.user.email.toLowerCase() === user.email.toLowerCase());

      const token = await getGoogleAccessToken();
      const meta = await findCloudBackupFile(token);

      if (!meta) {
        // First time connecting this Google account: upload current local data
        remoteFileIdRef.current = null;
        const localPayload = await buildLocalPayload();
        const fileId = await uploadCloudBackup(token, localPayload, null);
        remoteFileIdRef.current = fileId;
        setNeedsReconnect(false);
        await persistAuth({
          mode: 'google',
          user,
          lastSyncedAt: Date.now(),
          pendingSync: false,
        });
        setSyncStatus('synced');
        return 'signed_in';
      }

      remoteFileIdRef.current = meta.id;
      const remotePayload = await downloadCloudBackup(token, meta.id);
      if (!remotePayload) {
        const localPayload = await buildLocalPayload();
        const fileId = await uploadCloudBackup(token, localPayload, meta.id);
        remoteFileIdRef.current = fileId;
        setNeedsReconnect(false);
        await persistAuth({
          mode: 'google',
          user,
          lastSyncedAt: Date.now(),
          pendingSync: false,
        });
        setSyncStatus('synced');
        return 'signed_in';
      }

      if (isSameGoogleAccount) {
        const localPayload = await buildLocalPayload();
        const merged = mergeCloudSyncData(
          {
            updatedAt: previousAuth.pendingSync
              ? localPayload.updatedAt
              : (previousAuth.lastSyncedAt ?? 0),
            settings: localPayload.settings,
            profiles: localPayload.profiles,
            deletedProfileIds: localPayload.deletedProfileIds ?? {},
            sessionsClearedAt: localPayload.sessionsClearedAt ?? 0,
            sessions: localPayload.sessions,
          },
          remotePayload
        );
        await applyExternalSnapshot({
          settings: merged.settings,
          profiles: merged.profiles,
          sessions: merged.sessions,
          deletedProfileIds: merged.deletedProfileIds,
          sessionsClearedAt: merged.sessionsClearedAt,
          sessionMode: 'replace',
        });
        if (previousAuth.pendingSync || remotePayload.updatedAt < localPayload.updatedAt) {
          const uploadPayload: CloudSyncPayloadV1 = {
            schemaVersion: BACKUP_SCHEMA_VERSION,
            app: BACKUP_APP_ID,
            updatedAt: Math.max(localPayload.updatedAt, remotePayload.updatedAt, Date.now()),
            deviceLabel: getDeviceLabel(),
            settings: merged.settings,
            profiles: merged.profiles,
            deletedProfileIds: merged.deletedProfileIds,
            sessionsClearedAt: merged.sessionsClearedAt,
            sessions: merged.sessions,
          };
          const uploadedId = await uploadCloudBackup(token, uploadPayload, meta.id);
          remoteFileIdRef.current = uploadedId;
        }
        setNeedsReconnect(false);
        await persistAuth({
          mode: 'google',
          user,
          lastSyncedAt: Date.now(),
          pendingSync: false,
        });
        setSyncStatus('synced');
        return 'signed_in';
      }

      const sessions = await getAllSessionLogs();
      const hasLocalCustom = hasCustomLocalData(latestRef.current.profiles, sessions.length);

      if (hasLocalCustom) {
        setNeedsReconnect(false);
        setPendingConflict({
          user,
          remotePayload,
          remoteFileId: meta.id,
        });
        return 'conflict';
      }

      // Clean device: automatically restore from Google backup
      await applyExternalSnapshot({
        settings: remotePayload.settings,
        profiles: remotePayload.profiles,
        sessions: remotePayload.sessions,
        deletedProfileIds: remotePayload.deletedProfileIds,
        sessionsClearedAt: remotePayload.sessionsClearedAt,
        sessionMode: 'replace',
      });
      setNeedsReconnect(false);
      await persistAuth({
        mode: 'google',
        user,
        lastSyncedAt: Date.now(),
        pendingSync: false,
      });
      setSyncStatus('synced');
      return 'signed_in';
    } catch (err) {
      if (err instanceof GoogleAuthError && err.code === 'CONFIG_MISSING') {
        Alert.alert(curT.auth.configMissingTitle, curT.auth.configMissingBody);
      } else {
        Alert.alert(
          curT.appName,
          `${curT.auth.signInFailed}${err instanceof Error ? `\n${err.message}` : ''}`
        );
      }
      setSyncStatus('error');
      return 'error';
    } finally {
      signInInFlightRef.current = false;
      setAuthBusy(false);
    }
  }, [applyExternalSnapshot, buildLocalPayload, persistAuth]);

  const reconnectGoogleAccount = useCallback(async (): Promise<GoogleSignInOutcome> => {
    return signInWithGoogleAccount();
  }, [signInWithGoogleAccount]);

  const resolveConflict = useCallback(
    async (choice: CloudConflictChoice) => {
      if (!pendingConflict) return;
      const { user, remotePayload, remoteFileId } = pendingConflict;
      remoteFileIdRef.current = remoteFileId;
      setAuthBusy(true);
      try {
        const token = await getGoogleAccessToken();
        const localPayload = await buildLocalPayload();

        if (choice === 'restore_cloud') {
          await applyExternalSnapshot({
            settings: remotePayload.settings,
            profiles: remotePayload.profiles,
            sessions: remotePayload.sessions,
            deletedProfileIds: remotePayload.deletedProfileIds,
            sessionsClearedAt: remotePayload.sessionsClearedAt,
            sessionMode: 'replace',
          });
        } else if (choice === 'keep_local') {
          const id = await uploadCloudBackup(token, localPayload, remoteFileId);
          remoteFileIdRef.current = id;
        } else {
          // Merge both
          const merged = mergeCloudSyncData(
            {
              updatedAt: localPayload.updatedAt,
              settings: localPayload.settings,
              profiles: localPayload.profiles,
              deletedProfileIds: localPayload.deletedProfileIds ?? {},
              sessionsClearedAt: localPayload.sessionsClearedAt ?? 0,
              sessions: localPayload.sessions,
            },
            remotePayload
          );
          await applyExternalSnapshot({
            settings: merged.settings,
            profiles: merged.profiles,
            sessions: merged.sessions,
            deletedProfileIds: merged.deletedProfileIds,
            sessionsClearedAt: merged.sessionsClearedAt,
            sessionMode: 'replace',
          });
          const uploadPayload: CloudSyncPayloadV1 = {
            schemaVersion: BACKUP_SCHEMA_VERSION,
            app: BACKUP_APP_ID,
            updatedAt: Date.now(),
            deviceLabel: getDeviceLabel(),
            settings: merged.settings,
            profiles: merged.profiles,
            deletedProfileIds: merged.deletedProfileIds,
            sessionsClearedAt: merged.sessionsClearedAt,
            sessions: merged.sessions,
          };
          const id = await uploadCloudBackup(token, uploadPayload, remoteFileId);
          remoteFileIdRef.current = id;
        }

        setPendingConflict(null);
        await persistAuth({
          mode: 'google',
          user,
          lastSyncedAt: Date.now(),
          pendingSync: false,
        });
        setSyncStatus('synced');
      } catch (err) {
        Alert.alert(
          latestRef.current.t.appName,
          `${latestRef.current.t.auth.syncStatusError}${err instanceof Error ? `\n${err.message}` : ''}`
        );
      } finally {
        setAuthBusy(false);
      }
    },
    [applyExternalSnapshot, buildLocalPayload, pendingConflict, persistAuth]
  );

  const cancelConflict = useCallback(async () => {
    setPendingConflict(null);
    await signOutGoogle();
  }, []);

  const syncNow = useCallback(async () => {
    if (needsReconnect) {
      await reconnectGoogleAccount();
      return;
    }
    await runCloudSync({
      mergeLocal: latestRef.current.authState.pendingSync,
      silent: false,
    });
  }, [needsReconnect, reconnectGoogleAccount, runCloudSync]);

  const signOut = useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    await signOutGoogle();
    remoteFileIdRef.current = null;
    setNeedsReconnect(false);
    await persistAuth({
      mode: 'guest',
      user: null,
      lastSyncedAt: null,
      pendingSync: false,
    });
    setSyncStatus('idle');
    setSyncError(null);
  }, [persistAuth]);

  const deleteCloudData = useCallback(async (): Promise<boolean> => {
    const curT = latestRef.current.t;
    if (Platform.OS === 'web') {
      Alert.alert(curT.appName, curT.auth.webUnsupported);
      return false;
    }
    if (!isGoogleAuthConfigured()) {
      Alert.alert(curT.auth.configMissingTitle, curT.auth.configMissingBody);
      return false;
    }

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    if (signInInFlightRef.current || deletingCloudRef.current) {
      return false;
    }

    deletingCloudRef.current = true;
    setAuthBusy(true);
    setSyncError(null);
    try {
      await withFreshGoogleToken(async (token) => {
        await deleteAllCloudBackups(token, remoteFileIdRef.current);
      });
      await revokeGoogleAccess();

      remoteFileIdRef.current = null;
      setNeedsReconnect(false);
      setPendingConflict(null);
      await persistAuth({
        mode: 'guest',
        user: null,
        lastSyncedAt: null,
        pendingSync: false,
      });
      setSyncStatus('idle');
      setSyncError(null);
      Alert.alert(curT.appName, curT.auth.deleteCloudSuccess);
      return true;
    } catch (err) {
      if (isNetworkFailure(err)) {
        Alert.alert(curT.appName, curT.auth.deleteCloudOffline);
      } else if (isAuthInvalidError(err)) {
        setNeedsReconnect(true);
        setSyncStatus('error');
        Alert.alert(curT.appName, curT.auth.deleteCloudAuthRequired);
      } else {
        Alert.alert(
          curT.appName,
          `${curT.auth.deleteCloudFailed}${err instanceof Error ? `\n${err.message}` : ''}`
        );
      }
      return false;
    } finally {
      deletingCloudRef.current = false;
      setAuthBusy(false);
    }
  }, [persistAuth, withFreshGoogleToken]);

  const buildCurrentBackupBundle = useCallback(async (): Promise<BackupBundleV1> => {
    const sessions = await getAllSessionLogs();
    return createBackupBundle({
      settings: latestRef.current.settings,
      profiles: latestRef.current.profiles,
      sessions,
    });
  }, []);

  const showExportErrorAlert = useCallback((err: unknown) => {
    const curT = latestRef.current.t;
    Alert.alert(
      curT.appName,
      `${curT.backup.exportError}${err instanceof Error ? `\n${err.message}` : ''}`
    );
  }, []);

  const saveBackupToDevice = useCallback(async (): Promise<{ fileName: string } | null> => {
    try {
      const bundle = await buildCurrentBackupBundle();
      return await saveBackupToLocalDirectory(bundle);
    } catch (err) {
      showExportErrorAlert(err);
      return null;
    }
  }, [buildCurrentBackupBundle, showExportErrorAlert]);

  const shareBackup = useCallback(async (): Promise<boolean> => {
    const curT = latestRef.current.t;
    try {
      const bundle = await buildCurrentBackupBundle();
      await shareBackupFile(bundle, curT.backup.exportDialogTitle);
      return true;
    } catch (err) {
      showExportErrorAlert(err);
      return false;
    }
  }, [buildCurrentBackupBundle, showExportErrorAlert]);

  const pickBackupForImport = useCallback(async () => {
    const curT = latestRef.current.t;
    try {
      return await pickAndReadBackupFile();
    } catch (err) {
      const msg =
        err instanceof BackupValidationError
          ? curT.backup.importErrorInvalid
          : curT.backup.importErrorRead;
      Alert.alert(curT.appName, msg);
      return null;
    }
  }, []);

  const applyImportedBackup = useCallback(
    async (bundle: BackupBundleV1, mode: ImportRestoreMode) => {
      const localSessions = await getAllSessionLogs();
      const resolved = computeImportedData(
        {
          settings: latestRef.current.settings,
          profiles: latestRef.current.profiles,
          sessions: localSessions,
        },
        bundle,
        mode
      );

      await applyExternalSnapshot({
        settings: resolved.settings,
        profiles: resolved.profiles,
        sessions: resolved.sessions,
        sessionMode: 'replace',
      });
      notifyDataMutated();
    },
    [applyExternalSnapshot, notifyDataMutated]
  );

  return (
    <AuthSyncContext.Provider
      value={{
        authReady,
        authState,
        syncStatus,
        syncError,
        needsReconnect,
        authBusy,
        pendingConflict,
        continueAsGuest,
        signInWithGoogleAccount,
        reconnectGoogleAccount,
        resolveConflict,
        cancelConflict,
        syncNow,
        signOut,
        deleteCloudData,
        saveBackupToDevice,
        shareBackup,
        pickBackupForImport,
        applyImportedBackup,
      }}>
      {children}
    </AuthSyncContext.Provider>
  );
}

export function useAuthSync(): AuthSyncContextValue {
  const ctx = useContext(AuthSyncContext);
  if (!ctx) {
    throw new Error('useAuthSync must be used inside AuthSyncProvider');
  }
  return ctx;
}
