import * as Notifications from 'expo-notifications';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import {
  buildFocusDoneMessage,
  buildIndividualDoneMessage,
  buildRangeDoneMessage,
  buildRestDoneMessage,
  translations,
  type TranslationStrings,
} from '@/i18n/translations';
import {
  cancelAllScheduledAlarms,
  cancelScheduledNotificationById,
  configureForegroundNotificationHandler,
  type ExactAlarmRequestResult,
  getNotificationPermissionStatus,
  getSlotNotificationId,
  NOTIFICATION_ACTION,
  presentForegroundCompletionNotification,
  requestExactAlarmPermission,
  requestNotificationPermission,
  scheduleIndividualTimerAlarm,
  scheduleWindowAlarms,
  setupNotificationChannelsAndCategories,
} from '@/services/notification-service';
import { playAlarmFeedback, stopAlarmSound } from '@/services/sound-service';
import { speakAnnouncement, stopSpeech } from '@/services/speech-service';
import { useThemePreference } from '@/context/theme-context';
import {
  DEFAULT_PROFILES,
  DEFAULT_SETTINGS,
  initStorage,
  insertFocusSessionLog,
  loadDeletedProfileIds,
  loadIndividualTimerState,
  loadProfiles,
  loadRuntimeState,
  loadSessionsClearedAt,
  loadSettings,
  loadTimerMode,
  mergeMissingStarterProfiles,
  replaceAllSessionLogs,
  saveDeletedProfileIds,
  saveIndividualTimerState,
  saveProfiles,
  saveRuntimeState,
  saveSessionsClearedAt,
  saveSettings,
  saveTimerMode,
  upsertSessionLogs,
} from '@/services/storage-service';
import type {
  AlarmEvent,
  AppSettings,
  FocusProfile,
  FocusSessionLog,
  IndividualTimerState,
  RuntimeTimerState,
  TimelineSlot,
  TimerMode,
  TimerPhase,
} from '@/types/focus';
import {
  buildWindowSchedule,
  findSlotAtTime,
  getDurationWindowKey,
  getLocalDateKey,
  getWindowKey,
  isDurationProfile,
  isDurationWindowKey,
  resolveProfileWindow,
} from '@/utils/schedule-calculator';

interface FocusContextValue {
  ready: boolean;
  nowMs: number;
  settings: AppSettings;
  t: TranslationStrings;
  timerMode: TimerMode;
  individualTimer: IndividualTimerState;
  profiles: FocusProfile[];
  activeProfile: FocusProfile;
  slots: TimelineSlot[];
  windowStartAt: number | null;
  windowEndAt: number | null;
  isActiveDay: boolean;
  phase: TimerPhase;
  currentSlot: TimelineSlot | null;
  remainingMs: number;
  progress: number;
  todayFocusMinutes: number;
  completedCyclesToday: number;
  nextAlarmAt: number | null;
  activeAlarm: AlarmEvent | null;
  statsRevision: number;
  notificationsGranted: boolean;
  exactAlarmGranted: boolean;
  hasMissingPermissions: boolean;
  guideVisible: boolean;
  openGuide: () => void;
  closeGuide: () => void;
  setNotificationsGrantedState: (granted: boolean) => void;
  setExactAlarmGrantedState: (granted: boolean) => void;
  refreshPermissions: () => Promise<void>;
  requestNotificationsWithSync: (openSettingsIfBlocked?: boolean) => Promise<boolean>;
  requestExactAlarmWithSync: () => Promise<ExactAlarmRequestResult>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  setTimerMode: (mode: TimerMode) => Promise<void>;
  setIndividualDuration: (minutes: number) => Promise<void>;
  startIndividualTimer: (overrideMinutes?: number) => Promise<void>;
  saveProfile: (profile: FocusProfile, startImmediately?: boolean) => Promise<void>;
  setActiveProfileId: (id: string) => Promise<void>;
  selectStarterProfile: (id: string) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  startFocus: () => Promise<void>;
  stopFocus: () => Promise<void>;
  pauseTimer: () => Promise<void>;
  resumeTimer: () => Promise<void>;
  startRestFromAck: () => Promise<void>;
  startFocusFromAck: () => Promise<void>;
  skipRest: () => Promise<void>;
  snooze5Min: () => Promise<void>;
  resetDay: () => Promise<void>;
  dismissAlarmModal: () => void;
  testAlarm: () => Promise<void>;
  bumpStatsRevision: () => void;
  markSessionsCleared: () => Promise<void>;
  localMutationVersion: number;
  deletedProfileIds: Record<string, number>;
  sessionsClearedAt: number;
  settingsUpdatedAt: number;
  notifyDataMutated: () => void;
  applyExternalSnapshot: (params: {
    settings: AppSettings;
    profiles: FocusProfile[];
    sessions: FocusSessionLog[];
    deletedProfileIds?: Record<string, number>;
    sessionsClearedAt?: number;
    sessionMode: 'merge' | 'replace';
  }) => Promise<void>;
}

const FocusContext = createContext<FocusContextValue | null>(null);

configureForegroundNotificationHandler();

function isRuntimeHalted(r: RuntimeTimerState | null | undefined): boolean {
  return (
    !r ||
    !r.startedByUser ||
    r.phase === 'inactive' ||
    r.phase === 'completed_range' ||
    r.pausedAt !== null ||
    r.pendingAckType !== null
  );
}

function buildInactiveRuntime(
  profileId: string,
  windowKey: string,
  completedFocusMinutesToday: number = 0,
  completedCyclesToday: number = 0
): RuntimeTimerState {
  return {
    profileId,
    windowKey,
    phase: 'inactive',
    currentSlotIndex: 0,
    pausedAt: null,
    shiftOffsetMs: 0,
    pendingAckType: null,
    completedFocusMinutesToday,
    completedCyclesToday,
    startedByUser: false,
    sessionStartedAt: null,
  };
}

function buildStartedRuntime(params: {
  profile: FocusProfile;
  win: { windowStartAt: number; windowEndAt: number; isActiveDay: boolean } | null;
  slots: TimelineSlot[];
  windowKey: string;
  nowMs: number;
  sessionStartedAt?: number | null;
  completedFocusMinutesToday?: number;
  completedCyclesToday?: number;
}): RuntimeTimerState {
  const {
    profile,
    win,
    slots,
    windowKey,
    nowMs,
    sessionStartedAt = null,
    completedFocusMinutesToday = 0,
    completedCyclesToday = 0,
  } = params;

  if (!win || !win.isActiveDay) {
    return {
      profileId: profile.id,
      windowKey,
      phase: 'outside_range',
      currentSlotIndex: 0,
      pausedAt: null,
      shiftOffsetMs: 0,
      pendingAckType: null,
      completedFocusMinutesToday,
      completedCyclesToday,
      startedByUser: true,
      sessionStartedAt,
    };
  }

  const slot = findSlotAtTime(slots, nowMs, 0);
  if (!slot) {
    return {
      profileId: profile.id,
      windowKey,
      phase: nowMs >= win.windowEndAt ? 'completed_range' : 'outside_range',
      currentSlotIndex: 0,
      pausedAt: null,
      shiftOffsetMs: 0,
      pendingAckType: null,
      completedFocusMinutesToday,
      completedCyclesToday,
      startedByUser: true,
      sessionStartedAt,
    };
  }

  // If the user taps Start Focus during a scheduled rest slot, jump straight into the next focus slot
  if (slot.type === 'rest') {
    const nextFocusSlot = slots[slot.index + 1];
    if (nextFocusSlot) {
      return {
        profileId: profile.id,
        windowKey,
        phase: 'focusing',
        currentSlotIndex: nextFocusSlot.index,
        pausedAt: null,
        shiftOffsetMs: nowMs - nextFocusSlot.startAt,
        pendingAckType: null,
        completedFocusMinutesToday,
        completedCyclesToday,
        startedByUser: true,
        sessionStartedAt,
      };
    }
    return {
      profileId: profile.id,
      windowKey,
      phase: 'resting',
      currentSlotIndex: slot.index,
      pausedAt: null,
      shiftOffsetMs: 0,
      pendingAckType: null,
      completedFocusMinutesToday,
      completedCyclesToday,
      startedByUser: true,
      sessionStartedAt,
    };
  }

  return {
    profileId: profile.id,
    windowKey,
    phase: 'focusing',
    currentSlotIndex: slot.index,
    pausedAt: null,
    shiftOffsetMs: 0,
    pendingAckType: null,
    completedFocusMinutesToday,
    completedCyclesToday,
    startedByUser: true,
    sessionStartedAt,
  };
}

function buildDefaultIndividualTimer(
  nowMs: number,
  durationMinutes: number = 25
): IndividualTimerState {
  return {
    durationMinutes: Math.max(1, Math.round(durationMinutes)),
    status: 'idle',
    startedAt: null,
    endAt: null,
    pausedAt: null,
    dateKey: getLocalDateKey(nowMs),
    completedFocusMinutesToday: 0,
    completedCyclesToday: 0,
  };
}

function normalizeIndividualForDate(
  state: IndividualTimerState | null | undefined,
  nowMs: number
): IndividualTimerState {
  if (!state) {
    return buildDefaultIndividualTimer(nowMs);
  }
  const safeDuration =
    Number.isFinite(state.durationMinutes) && state.durationMinutes >= 1
      ? Math.round(state.durationMinutes)
      : 25;
  const todayKey = getLocalDateKey(nowMs);

  if (state.status === 'running' || state.status === 'paused') {
    return {
      ...state,
      durationMinutes: safeDuration,
    };
  }

  if (state.dateKey !== todayKey) {
    return buildDefaultIndividualTimer(nowMs, safeDuration);
  }

  return {
    ...state,
    durationMinutes: safeDuration,
  };
}

export function FocusProvider({ children }: { children: React.ReactNode }) {
  const { setThemeMode } = useThemePreference();
  const [ready, setReady] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [profiles, setProfiles] = useState<FocusProfile[]>(DEFAULT_PROFILES);
  const [runtime, setRuntime] = useState<RuntimeTimerState | null>(null);
  const [timerMode, setTimerModeState] = useState<TimerMode>('profile');
  const [individualTimer, setIndividualTimer] = useState<IndividualTimerState>(() =>
    buildDefaultIndividualTimer(Date.now())
  );
  const [activeAlarm, setActiveAlarm] = useState<AlarmEvent | null>(null);
  const [statsRevision, setStatsRevision] = useState(0);
  const [notificationsGranted, setNotificationsGranted] = useState(true);
  const [exactAlarmGranted, setExactAlarmGranted] = useState(true);
  const [guideVisible, setGuideVisible] = useState(false);
  const [localMutationVersion, setLocalMutationVersion] = useState(0);
  const [deletedProfileIds, setDeletedProfileIds] = useState<Record<string, number>>({});
  const [sessionsClearedAt, setSessionsClearedAt] = useState(0);
  const [settingsUpdatedAt, setSettingsUpdatedAt] = useState(0);

  const handledSlotsRef = useRef<Set<string>>(new Set());
  const handledIndividualRef = useRef<Set<string>>(new Set());
  const lastNotificationResponseIdRef = useRef<string | null>(null);

  const notifyDataMutated = useCallback(() => {
    setLocalMutationVersion((v) => v + 1);
  }, []);

  const activeProfile = useMemo(
    () => profiles.find((p) => p.isActive) ?? profiles[0] ?? DEFAULT_PROFILES[0],
    [profiles]
  );

  const activeDurationAnchor =
    isDurationProfile(activeProfile) &&
    runtime &&
    runtime.profileId === activeProfile.id &&
    runtime.startedByUser &&
    typeof runtime.sessionStartedAt === 'number'
      ? runtime.sessionStartedAt
      : null;

  const resolvedWindow = useMemo(
    () => resolveProfileWindow(activeProfile, nowMs, activeDurationAnchor),
    [activeDurationAnchor, activeProfile, nowMs]
  );

  const slots = useMemo(() => {
    if (!resolvedWindow) return [];
    return buildWindowSchedule(
      activeProfile,
      resolvedWindow.windowStartAt,
      resolvedWindow.windowEndAt
    ).slots;
  }, [activeProfile, resolvedWindow]);

  const windowKey = useMemo(() => {
    if (isDurationProfile(activeProfile)) {
      return activeDurationAnchor !== null
        ? getDurationWindowKey(activeProfile.id, activeDurationAnchor)
        : `${activeProfile.id}:dur:preview`;
    }
    if (!resolvedWindow) return `${activeProfile.id}:none`;
    return getWindowKey(activeProfile.id, resolvedWindow.windowStartAt);
  }, [activeDurationAnchor, activeProfile, resolvedWindow]);

  const syncNotifications = useCallback(
    async (
      targetProfile: FocusProfile,
      targetSlots: TimelineSlot[],
      targetSettings: AppSettings,
      shiftOffsetMs: number,
      isPausedOrAwaiting: boolean
    ) => {
      if (isPausedOrAwaiting) {
        await cancelAllScheduledAlarms();
        return;
      }
      await scheduleWindowAlarms({
        profile: targetProfile,
        slots: targetSlots,
        settings: targetSettings,
        shiftOffsetMs,
      });
    },
    []
  );

  // Initial load
  useEffect(() => {
    let mounted = true;
    (async () => {
      await initStorage();
      const [
        loadedSettings,
        loadedProfiles,
        loadedRuntime,
        loadedMode,
        loadedIndividual,
        loadedDeletedIds,
        loadedSessionsClearedAt,
      ] = await Promise.all([
        loadSettings(),
        loadProfiles(),
        loadRuntimeState(),
        loadTimerMode(),
        loadIndividualTimerState(),
        loadDeletedProfileIds(),
        loadSessionsClearedAt(),
      ]);
      if (!mounted) return;

      const { profiles: hydratedProfiles, changed: addedStarters } =
        mergeMissingStarterProfiles(loadedProfiles, loadedDeletedIds);
      if (addedStarters) {
        await saveProfiles(hydratedProfiles);
      }

      setSettings(loadedSettings);
      setThemeMode(loadedSettings.themeMode);
      setProfiles(hydratedProfiles);
      setDeletedProfileIds(loadedDeletedIds);
      setSessionsClearedAt(loadedSessionsClearedAt);
      await setupNotificationChannelsAndCategories(loadedSettings.language);

      const currentActive =
        hydratedProfiles.find((p) => p.isActive) ??
        hydratedProfiles[0] ??
        DEFAULT_PROFILES[0];
      const now = Date.now();
      const loadedDurationAnchor =
        isDurationProfile(currentActive) &&
        loadedRuntime &&
        loadedRuntime.profileId === currentActive.id &&
        loadedRuntime.startedByUser &&
        typeof loadedRuntime.sessionStartedAt === 'number'
          ? loadedRuntime.sessionStartedAt
          : null;
      const win = resolveProfileWindow(currentActive, now, loadedDurationAnchor);
      const winSlots = win
        ? buildWindowSchedule(currentActive, win.windowStartAt, win.windowEndAt).slots
        : [];
      const wKey = isDurationProfile(currentActive)
        ? loadedDurationAnchor !== null
          ? getDurationWindowKey(currentActive.id, loadedDurationAnchor)
          : `${currentActive.id}:dur:preview`
        : win
          ? getWindowKey(currentActive.id, win.windowStartAt)
          : `${currentActive.id}:none`;

      let initialRuntime: RuntimeTimerState;
      if (
        loadedRuntime &&
        loadedRuntime.windowKey === wKey &&
        loadedRuntime.startedByUser &&
        loadedRuntime.phase !== 'inactive'
      ) {
        initialRuntime = loadedRuntime;
      } else {
        const sameWindow = loadedRuntime && loadedRuntime.windowKey === wKey;
        initialRuntime = buildInactiveRuntime(
          currentActive.id,
          wKey,
          sameWindow ? loadedRuntime.completedFocusMinutesToday : 0,
          sameWindow ? loadedRuntime.completedCyclesToday : 0
        );
        await saveRuntimeState(initialRuntime);
      }

      let initialIndividual = normalizeIndividualForDate(loadedIndividual, now);
      if (
        initialIndividual.status === 'running' &&
        initialIndividual.startedAt !== null &&
        initialIndividual.endAt !== null &&
        now >= initialIndividual.endAt
      ) {
        const sessionId = `individual:${initialIndividual.startedAt}:${initialIndividual.endAt}`;
        handledIndividualRef.current.add(sessionId);
        const todayKey = getLocalDateKey(now);
        const baseMin =
          initialIndividual.dateKey === todayKey
            ? initialIndividual.completedFocusMinutesToday
            : 0;
        const baseCycles =
          initialIndividual.dateKey === todayKey
            ? initialIndividual.completedCyclesToday
            : 0;
        await insertFocusSessionLog({
          id: sessionId,
          dateKey: getLocalDateKey(initialIndividual.endAt),
          profileId: 'individual-timer',
          profileName: translations[loadedSettings.language].today.individualTimer.sessionName,
          focusMinutes: initialIndividual.durationMinutes,
          completedAt: initialIndividual.endAt,
        });
        initialIndividual = {
          ...initialIndividual,
          status: 'completed',
          pausedAt: null,
          dateKey: todayKey,
          completedFocusMinutesToday: baseMin + initialIndividual.durationMinutes,
          completedCyclesToday: baseCycles + 1,
        };
        setStatsRevision((v) => v + 1);
        notifyDataMutated();
      }
      await saveIndividualTimerState(initialIndividual);

      if (!mounted) return;
      setTimerModeState(loadedMode);
      setIndividualTimer(initialIndividual);
      setRuntime(initialRuntime);
      setReady(true);

      const permStatus = await getNotificationPermissionStatus();
      if (mounted) {
        setNotificationsGranted(permStatus.notificationsGranted);
        setExactAlarmGranted(permStatus.exactAlarmGranted);
      }

      if (loadedMode === 'individual') {
        if (initialIndividual.status === 'running' && initialIndividual.endAt !== null) {
          await scheduleIndividualTimerAlarm({
            durationMinutes: initialIndividual.durationMinutes,
            triggerAt: initialIndividual.endAt,
            settings: loadedSettings,
            nowMs: now,
          });
        } else {
          await cancelAllScheduledAlarms();
        }
      } else {
        await syncNotifications(
          currentActive,
          winSlots,
          loadedSettings,
          initialRuntime.shiftOffsetMs,
          isRuntimeHalted(initialRuntime)
        );
      }
    })();
    return () => {
      mounted = false;
    };
  }, [notifyDataMutated, setThemeMode, syncNotifications]);

  // Trigger alarm modal, audio, haptics, and speech
  const triggerAlarm = useCallback(
    async (event: AlarmEvent, currentSettings: AppSettings) => {
      setActiveAlarm(event);
      await playAlarmFeedback(event.type, {
        soundEnabled: currentSettings.soundEnabled,
        vibrationEnabled: currentSettings.vibrationEnabled,
      });

      if (currentSettings.voiceEnabled) {
        if (event.type === 'range_complete') {
          const bn = buildRangeDoneMessage(event.cumulativeFocusMinutes, 'bn');
          const en = buildRangeDoneMessage(event.cumulativeFocusMinutes, 'en');
          await speakAnnouncement(
            currentSettings.language === 'bn' ? bn.body : en.body,
            currentSettings.language,
            en.body
          );
        } else if (event.type === 'individual_complete') {
          const bn = buildIndividualDoneMessage(event.cumulativeFocusMinutes, 'bn');
          const en = buildIndividualDoneMessage(event.cumulativeFocusMinutes, 'en');
          await speakAnnouncement(
            currentSettings.language === 'bn' ? bn.body : en.body,
            currentSettings.language,
            en.body
          );
        } else if (event.type === 'focus_complete') {
          const bn = buildFocusDoneMessage(
            event.cumulativeFocusMinutes,
            event.restMinutes,
            'bn'
          );
          const en = buildFocusDoneMessage(
            event.cumulativeFocusMinutes,
            event.restMinutes,
            'en'
          );
          await speakAnnouncement(
            currentSettings.language === 'bn' ? bn.body : en.body,
            currentSettings.language,
            en.body
          );
        } else {
          const bn = buildRestDoneMessage('bn');
          const en = buildRestDoneMessage('en');
          await speakAnnouncement(
            currentSettings.language === 'bn' ? bn.body : en.body,
            currentSettings.language,
            en.body
          );
        }
      }
    },
    []
  );

  const evalContextRef = useRef({
    timerMode,
    individualTimer,
    runtime,
    activeProfile,
    resolvedWindow,
    slots,
    settings,
    windowKey,
  });

  useEffect(() => {
    evalContextRef.current = {
      timerMode,
      individualTimer,
      runtime,
      activeProfile,
      resolvedWindow,
      slots,
      settings,
      windowKey,
    };
  }, [
    timerMode,
    individualTimer,
    runtime,
    activeProfile,
    resolvedWindow,
    slots,
    settings,
    windowKey,
  ]);

  const appStateRef = useRef(AppState.currentState);

  const evaluateTick = useCallback(
    (tickNowMs: number) => {
      if (appStateRef.current !== 'active') return;
      const {
        timerMode: curMode,
        individualTimer: curIndividual,
        runtime: curRuntime,
        activeProfile: curProfile,
        resolvedWindow: curWindow,
        slots: curSlots,
        settings: curSettings,
        windowKey: curWindowKey,
      } = evalContextRef.current;

      if (curMode === 'individual') {
        const todayKey = getLocalDateKey(tickNowMs);
        if (
          curIndividual.status === 'running' &&
          curIndividual.startedAt !== null &&
          curIndividual.endAt !== null
        ) {
          if (tickNowMs >= curIndividual.endAt) {
            const sessionId = `individual:${curIndividual.startedAt}:${curIndividual.endAt}`;
            if (!handledIndividualRef.current.has(sessionId)) {
              handledIndividualRef.current.add(sessionId);

              const baseMin =
                curIndividual.dateKey === todayKey
                  ? curIndividual.completedFocusMinutesToday
                  : 0;
              const baseCycles =
                curIndividual.dateKey === todayKey
                  ? curIndividual.completedCyclesToday
                  : 0;

              void insertFocusSessionLog({
                id: sessionId,
                dateKey: getLocalDateKey(curIndividual.endAt),
                profileId: 'individual-timer',
                profileName: translations[curSettings.language].today.individualTimer.sessionName,
                focusMinutes: curIndividual.durationMinutes,
                completedAt: curIndividual.endAt,
              }).then(() => {
                setStatsRevision((v) => v + 1);
                notifyDataMutated();
              });

              const nextIndividual: IndividualTimerState = {
                ...curIndividual,
                status: 'completed',
                pausedAt: null,
                dateKey: todayKey,
                completedFocusMinutesToday: baseMin + curIndividual.durationMinutes,
                completedCyclesToday: baseCycles + 1,
              };
              setIndividualTimer(nextIndividual);
              void saveIndividualTimerState(nextIndividual);
              void cancelAllScheduledAlarms();
              const event: AlarmEvent = {
                type: 'individual_complete',
                slotIndex: 0,
                cumulativeFocusMinutes: curIndividual.durationMinutes,
                restMinutes: 0,
                triggeredAt: tickNowMs,
              };
              const isCatchUp = tickNowMs - curIndividual.endAt > 15_000;
              if (!isCatchUp) {
                void triggerAlarm(event, curSettings);
                void presentForegroundCompletionNotification({
                  event,
                  settings: curSettings,
                  showActions: false,
                });
              }
            }
          }
          return;
        }

        if (
          (curIndividual.status === 'idle' || curIndividual.status === 'completed') &&
          curIndividual.dateKey !== todayKey
        ) {
          const rolled = buildDefaultIndividualTimer(tickNowMs, curIndividual.durationMinutes);
          setIndividualTimer(rolled);
          void saveIndividualTimerState(rolled);
        }
        return;
      }

      if (!curRuntime || !curWindow) return;

      // Reset runtime to inactive when day/window rolls over (duration sessions persist until stopped/reset)
      if (curRuntime.windowKey !== curWindowKey) {
        const keepDurationSession =
          isDurationProfile(curProfile) &&
          curRuntime.profileId === curProfile.id &&
          isDurationWindowKey(curRuntime.windowKey);
        if (!keepDurationSession) {
          const next = buildInactiveRuntime(curProfile.id, curWindowKey);
          setRuntime(next);
          void saveRuntimeState(next);
          void syncNotifications(curProfile, curSlots, curSettings, 0, true);
          return;
        }
      }

      if (isRuntimeHalted(curRuntime) || curSlots.length === 0) {
        return;
      }

      const shift = curRuntime.shiftOffsetMs;
      const lastSlot = curSlots[curSlots.length - 1];
      const windowEndedAt = lastSlot.endAt + shift;

      // Check if the current slot just completed
      const currentSlot = curSlots[curRuntime.currentSlotIndex];
      if (currentSlot && tickNowMs >= currentSlot.endAt + shift) {
        const slotKey = `${curWindowKey}:${currentSlot.index}`;
        if (!handledSlotsRef.current.has(slotKey)) {
          handledSlotsRef.current.add(slotKey);

          const isFinal =
            currentSlot.index === lastSlot.index || tickNowMs >= windowEndedAt;
          const completedMinutes =
            currentSlot.type === 'focus'
              ? curRuntime.completedFocusMinutesToday + currentSlot.durationMinutes
              : curRuntime.completedFocusMinutesToday;
          const completedCycles =
            currentSlot.type === 'focus'
              ? curRuntime.completedCyclesToday + 1
              : curRuntime.completedCyclesToday;

          if (currentSlot.type === 'focus') {
            void insertFocusSessionLog({
              id: slotKey,
              dateKey: getLocalDateKey(currentSlot.endAt + shift),
              profileId: curProfile.id,
              profileName: curProfile.name,
              focusMinutes: currentSlot.durationMinutes,
              completedAt: currentSlot.endAt + shift,
            }).then(() => {
              setStatsRevision((v) => v + 1);
              notifyDataMutated();
            });
          }

          const isCatchUp = tickNowMs - (currentSlot.endAt + shift) > 15_000;

          if (isFinal) {
            const nextState: RuntimeTimerState = {
              ...curRuntime,
              phase: 'completed_range',
              completedFocusMinutesToday: completedMinutes,
              completedCyclesToday: completedCycles,
            };
            setRuntime(nextState);
            void saveRuntimeState(nextState);
            void cancelAllScheduledAlarms();
            if (!isCatchUp) {
              const event: AlarmEvent = {
                type: 'range_complete',
                slotIndex: currentSlot.index,
                cumulativeFocusMinutes: completedMinutes,
                restMinutes: curProfile.restMinutes,
                triggeredAt: tickNowMs,
              };
              void triggerAlarm(event, curSettings);
              void presentForegroundCompletionNotification({
                event,
                settings: curSettings,
                showActions: false,
              });
            }
            return;
          }

          if (!curSettings.autoContinue) {
            const ackType = currentSlot.type === 'focus' ? 'rest' : 'focus';
            const nextState: RuntimeTimerState = {
              ...curRuntime,
              phase: ackType === 'rest' ? 'awaiting_rest_ack' : 'awaiting_focus_ack',
              pausedAt: currentSlot.endAt + shift,
              pendingAckType: ackType,
              completedFocusMinutesToday: completedMinutes,
              completedCyclesToday: completedCycles,
            };
            setRuntime(nextState);
            void saveRuntimeState(nextState);
            void cancelAllScheduledAlarms();
            const event: AlarmEvent = {
              type: currentSlot.type === 'focus' ? 'focus_complete' : 'rest_complete',
              slotIndex: currentSlot.index,
              cumulativeFocusMinutes: completedMinutes,
              restMinutes: curProfile.restMinutes,
              triggeredAt: tickNowMs,
            };
            if (!isCatchUp) {
              void triggerAlarm(event, curSettings);
              void presentForegroundCompletionNotification({
                event,
                settings: curSettings,
                showActions: true,
              });
            } else {
              setActiveAlarm(event);
            }
            return;
          }

          // Auto-continue: jump to the slot matching tickNowMs
          const activeAtNow = findSlotAtTime(curSlots, tickNowMs, shift);
          if (activeAtNow) {
            const nextState: RuntimeTimerState = {
              ...curRuntime,
              currentSlotIndex: activeAtNow.index,
              phase: activeAtNow.type === 'focus' ? 'focusing' : 'resting',
              completedFocusMinutesToday: completedMinutes,
              completedCyclesToday: completedCycles,
            };
            setRuntime(nextState);
            void saveRuntimeState(nextState);
            if (!isCatchUp) {
              const event: AlarmEvent = {
                type: currentSlot.type === 'focus' ? 'focus_complete' : 'rest_complete',
                slotIndex: currentSlot.index,
                cumulativeFocusMinutes: completedMinutes,
                restMinutes: curProfile.restMinutes,
                triggeredAt: tickNowMs,
              };
              void cancelScheduledNotificationById(
                getSlotNotificationId(curProfile.id, currentSlot.index)
              );
              void triggerAlarm(event, curSettings);
              void presentForegroundCompletionNotification({
                event,
                settings: curSettings,
                showActions: true,
              });
            }
          }
        }
        return;
      }

      // Normal progression check when entering window from outside_range
      const slotAtNow = findSlotAtTime(curSlots, tickNowMs, shift);
      if (
        slotAtNow &&
        (curRuntime.phase === 'outside_range' ||
          curRuntime.currentSlotIndex !== slotAtNow.index)
      ) {
        const nextState: RuntimeTimerState = {
          ...curRuntime,
          currentSlotIndex: slotAtNow.index,
          phase: slotAtNow.type === 'focus' ? 'focusing' : 'resting',
        };
        setRuntime(nextState);
        void saveRuntimeState(nextState);
      } else if (!slotAtNow && tickNowMs >= windowEndedAt) {
        const nextState: RuntimeTimerState = {
          ...curRuntime,
          phase: 'completed_range',
        };
        setRuntime(nextState);
        void saveRuntimeState(nextState);
      }
    },
    [notifyDataMutated, syncNotifications, triggerAlarm]
  );

  const permStateRef = useRef({ notificationsGranted: true, exactAlarmGranted: true });
  useEffect(() => {
    permStateRef.current = { notificationsGranted, exactAlarmGranted };
  }, [notificationsGranted, exactAlarmGranted]);

  const resyncActiveTimerNotifications = useCallback(async () => {
    const {
      timerMode: curMode,
      individualTimer: curIndividual,
      runtime: curRuntime,
      activeProfile: curProfile,
      slots: curSlots,
      settings: curSettings,
    } = evalContextRef.current;

    if (curMode === 'individual') {
      if (curIndividual.status === 'running' && curIndividual.endAt !== null) {
        await scheduleIndividualTimerAlarm({
          durationMinutes: curIndividual.durationMinutes,
          triggerAt: curIndividual.endAt,
          settings: curSettings,
        });
      }
      return;
    }

    if (!isRuntimeHalted(curRuntime)) {
      await syncNotifications(
        curProfile,
        curSlots,
        curSettings,
        curRuntime?.shiftOffsetMs ?? 0,
        false
      );
    }
  }, [syncNotifications]);

  const refreshPermissions = useCallback(async () => {
    const prev = permStateRef.current;
    const status = await getNotificationPermissionStatus();
    setNotificationsGranted(status.notificationsGranted);
    setExactAlarmGranted(status.exactAlarmGranted);
    if (
      (!prev.notificationsGranted && status.notificationsGranted) ||
      (!prev.exactAlarmGranted && status.exactAlarmGranted)
    ) {
      await resyncActiveTimerNotifications();
    }
  }, [resyncActiveTimerNotifications]);

  const requestNotificationsWithSync = useCallback(
    async (openSettingsIfBlocked: boolean = true): Promise<boolean> => {
      const granted = await requestNotificationPermission(openSettingsIfBlocked);
      setNotificationsGranted(granted);
      if (granted) {
        await resyncActiveTimerNotifications();
      }
      return granted;
    },
    [resyncActiveTimerNotifications]
  );

  const requestExactAlarmWithSync = useCallback(async (): Promise<ExactAlarmRequestResult> => {
    const result = await requestExactAlarmPermission();
    setExactAlarmGranted(result.granted);
    if (result.granted) {
      await resyncActiveTimerNotifications();
    }
    return result;
  }, [resyncActiveTimerNotifications]);

  const openGuide = useCallback(() => setGuideVisible(true), []);
  const closeGuide = useCallback(() => setGuideVisible(false), []);

  // Foreground 1-second clock tick & AppState sync
  useEffect(() => {
    if (!ready) return;
    appStateRef.current = AppState.currentState;
    const interval = setInterval(() => {
      if (appStateRef.current !== 'active') return;
      const now = Date.now();
      setNowMs(now);
      evaluateTick(now);
    }, 1000);
    const sub = AppState.addEventListener('change', (state) => {
      appStateRef.current = state;
      if (state === 'active') {
        const now = Date.now();
        setNowMs(now);
        evaluateTick(now);
        void refreshPermissions();
      }
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [evaluateTick, ready, refreshPermissions]);

  const pauseTimer = useCallback(async () => {
    if (timerMode === 'individual') {
      if (individualTimer.status !== 'running') return;
      const next: IndividualTimerState = {
        ...individualTimer,
        status: 'paused',
        pausedAt: Date.now(),
      };
      setIndividualTimer(next);
      await saveIndividualTimerState(next);
      await cancelAllScheduledAlarms();
      return;
    }

    if (!runtime || runtime.pausedAt !== null) return;
    const next: RuntimeTimerState = {
      ...runtime,
      phase: 'paused',
      pausedAt: Date.now(),
    };
    setRuntime(next);
    await saveRuntimeState(next);
    await cancelAllScheduledAlarms();
  }, [individualTimer, runtime, timerMode]);

  const resumeTimer = useCallback(async () => {
    if (timerMode === 'individual') {
      if (
        individualTimer.status !== 'paused' ||
        individualTimer.pausedAt === null ||
        individualTimer.startedAt === null ||
        individualTimer.endAt === null
      ) {
        return;
      }
      const now = Date.now();
      const delta = Math.max(0, now - individualTimer.pausedAt);
      const nextStartedAt = individualTimer.startedAt + delta;
      const nextEndAt = individualTimer.endAt + delta;
      const next: IndividualTimerState = {
        ...individualTimer,
        status: 'running',
        startedAt: nextStartedAt,
        endAt: nextEndAt,
        pausedAt: null,
      };
      setIndividualTimer(next);
      await saveIndividualTimerState(next);
      await scheduleIndividualTimerAlarm({
        durationMinutes: next.durationMinutes,
        triggerAt: nextEndAt,
        settings,
        nowMs: now,
      });
      return;
    }

    if (!runtime || runtime.pausedAt === null) return;
    const now = Date.now();
    const delta = Math.max(0, now - runtime.pausedAt);
    const nextShift = runtime.shiftOffsetMs + delta;
    const currentSlot = slots[runtime.currentSlotIndex];
    const nextPhase: TimerPhase = currentSlot
      ? currentSlot.type === 'focus'
        ? 'focusing'
        : 'resting'
      : 'outside_range';
    const next: RuntimeTimerState = {
      ...runtime,
      phase: nextPhase,
      pausedAt: null,
      pendingAckType: null,
      shiftOffsetMs: nextShift,
    };
    setRuntime(next);
    await saveRuntimeState(next);
    await syncNotifications(activeProfile, slots, settings, nextShift, false);
  }, [activeProfile, individualTimer, runtime, settings, slots, syncNotifications, timerMode]);

  const advanceFromAck = useCallback(
    async (expectedNextType: 'rest' | 'focus') => {
      stopAlarmSound();
      await stopSpeech();
      setActiveAlarm(null);
      if (!runtime) return;

      const now = Date.now();
      const waitDelta = runtime.pausedAt ? Math.max(0, now - runtime.pausedAt) : 0;
      const nextShift = runtime.shiftOffsetMs + waitDelta;
      const nextIndex = Math.min(runtime.currentSlotIndex + 1, Math.max(0, slots.length - 1));
      const nextSlot = slots[nextIndex];
      const nextPhase: TimerPhase = nextSlot
        ? nextSlot.type === expectedNextType
          ? expectedNextType === 'rest'
            ? 'resting'
            : 'focusing'
          : nextSlot.type === 'focus'
            ? 'focusing'
            : 'resting'
        : 'completed_range';

      const next: RuntimeTimerState = {
        ...runtime,
        currentSlotIndex: nextIndex,
        phase: nextPhase,
        pausedAt: null,
        pendingAckType: null,
        shiftOffsetMs: nextShift,
      };
      setRuntime(next);
      await saveRuntimeState(next);
      await syncNotifications(activeProfile, slots, settings, nextShift, false);
    },
    [activeProfile, runtime, settings, slots, syncNotifications]
  );

  const startRestFromAck = useCallback(async () => {
    await advanceFromAck('rest');
  }, [advanceFromAck]);

  const startFocusFromAck = useCallback(async () => {
    await advanceFromAck('focus');
  }, [advanceFromAck]);

  const skipRest = useCallback(async () => {
    stopAlarmSound();
    await stopSpeech();
    setActiveAlarm(null);
    if (!runtime) return;

    const now = Date.now();
    const currentSlot = slots[runtime.currentSlotIndex];
    // If awaiting rest after focus, skip next rest slot and jump straight to following focus slot
    if (runtime.pendingAckType === 'rest') {
      const restSlot = slots[runtime.currentSlotIndex + 1];
      const nextFocusSlot = slots[runtime.currentSlotIndex + 2];
      if (!nextFocusSlot) {
        const next: RuntimeTimerState = {
          ...runtime,
          phase: 'completed_range',
          pausedAt: null,
          pendingAckType: null,
        };
        setRuntime(next);
        await saveRuntimeState(next);
        await cancelAllScheduledAlarms();
        return;
      }
      const nextShift = now - nextFocusSlot.startAt;
      const next: RuntimeTimerState = {
        ...runtime,
        currentSlotIndex: nextFocusSlot.index,
        phase: 'focusing',
        pausedAt: null,
        pendingAckType: null,
        shiftOffsetMs: restSlot ? nextShift : runtime.shiftOffsetMs,
      };
      setRuntime(next);
      await saveRuntimeState(next);
      await syncNotifications(activeProfile, slots, settings, next.shiftOffsetMs, false);
      return;
    }

    // If currently in resting phase, jump straight to next focus slot
    if (currentSlot?.type === 'rest') {
      const nextFocusSlot = slots[runtime.currentSlotIndex + 1];
      if (!nextFocusSlot) {
        const next: RuntimeTimerState = {
          ...runtime,
          phase: 'completed_range',
          pausedAt: null,
          pendingAckType: null,
        };
        setRuntime(next);
        await saveRuntimeState(next);
        await cancelAllScheduledAlarms();
        return;
      }
      const nextShift = now - nextFocusSlot.startAt;
      const next: RuntimeTimerState = {
        ...runtime,
        currentSlotIndex: nextFocusSlot.index,
        phase: 'focusing',
        pausedAt: null,
        pendingAckType: null,
        shiftOffsetMs: nextShift,
      };
      setRuntime(next);
      await saveRuntimeState(next);
      await syncNotifications(activeProfile, slots, settings, nextShift, false);
    }
  }, [activeProfile, runtime, settings, slots, syncNotifications]);

  const snooze5Min = useCallback(async () => {
    stopAlarmSound();
    await stopSpeech();
    setActiveAlarm(null);
    if (!runtime) return;

    const now = Date.now();
    const currentSlot = slots[runtime.currentSlotIndex];
    if (!currentSlot) return;

    const targetEnd = now + 5 * 60_000;
    const nextShift = targetEnd - currentSlot.endAt;
    handledSlotsRef.current.delete(`${windowKey}:${currentSlot.index}`);

    const next: RuntimeTimerState = {
      ...runtime,
      phase: currentSlot.type === 'focus' ? 'focusing' : 'resting',
      pausedAt: null,
      pendingAckType: null,
      shiftOffsetMs: nextShift,
    };
    setRuntime(next);
    await saveRuntimeState(next);
    await syncNotifications(activeProfile, slots, settings, nextShift, false);
  }, [activeProfile, runtime, settings, slots, syncNotifications, windowKey]);

  const startFocus = useCallback(async () => {
    stopAlarmSound();
    await stopSpeech();
    setActiveAlarm(null);
    handledSlotsRef.current.clear();

    const now = Date.now();
    const isDur = isDurationProfile(activeProfile);
    const startWin = isDur
      ? resolveProfileWindow(activeProfile, now, now)
      : resolvedWindow;
    const startSlots =
      isDur && startWin
        ? buildWindowSchedule(activeProfile, startWin.windowStartAt, startWin.windowEndAt).slots
        : slots;
    const startWindowKey = isDur
      ? getDurationWindowKey(activeProfile.id, now)
      : windowKey;
    const preserveTotals = !isDur && runtime?.windowKey === startWindowKey;

    const next = buildStartedRuntime({
      profile: activeProfile,
      win: startWin,
      slots: startSlots,
      windowKey: startWindowKey,
      nowMs: now,
      sessionStartedAt: isDur ? now : null,
      completedFocusMinutesToday: preserveTotals ? runtime.completedFocusMinutesToday : 0,
      completedCyclesToday: preserveTotals ? runtime.completedCyclesToday : 0,
    });
    setRuntime(next);
    await saveRuntimeState(next);
    await syncNotifications(
      activeProfile,
      startSlots,
      settings,
      next.shiftOffsetMs,
      isRuntimeHalted(next)
    );
  }, [activeProfile, resolvedWindow, runtime, settings, slots, syncNotifications, windowKey]);

  const stopFocus = useCallback(async () => {
    stopAlarmSound();
    await stopSpeech();
    setActiveAlarm(null);
    handledSlotsRef.current.clear();

    if (timerMode === 'individual') {
      const next: IndividualTimerState = {
        ...normalizeIndividualForDate(individualTimer, Date.now()),
        status: 'idle',
        startedAt: null,
        endAt: null,
        pausedAt: null,
      };
      setIndividualTimer(next);
      await saveIndividualTimerState(next);
      await cancelAllScheduledAlarms();
      return;
    }

    const next = buildInactiveRuntime(
      activeProfile.id,
      windowKey,
      runtime?.windowKey === windowKey ? runtime.completedFocusMinutesToday : 0,
      runtime?.windowKey === windowKey ? runtime.completedCyclesToday : 0
    );
    setRuntime(next);
    await saveRuntimeState(next);
    await cancelAllScheduledAlarms();
  }, [activeProfile.id, individualTimer, runtime, timerMode, windowKey]);

  const resetDay = useCallback(async () => {
    stopAlarmSound();
    await stopSpeech();
    setActiveAlarm(null);
    handledSlotsRef.current.clear();

    if (timerMode === 'individual') {
      const next = buildDefaultIndividualTimer(Date.now(), individualTimer.durationMinutes);
      setIndividualTimer(next);
      await saveIndividualTimerState(next);
      await cancelAllScheduledAlarms();
      return;
    }

    const next = buildInactiveRuntime(activeProfile.id, windowKey, 0, 0);
    setRuntime(next);
    await saveRuntimeState(next);
    await cancelAllScheduledAlarms();
  }, [activeProfile.id, individualTimer.durationMinutes, timerMode, windowKey]);

  // Listen for notification action buttons & recover cold-start action
  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;

    const handleActionResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      const key = `${response.notification.request.identifier}:${response.actionIdentifier}`;
      if (lastNotificationResponseIdRef.current === key) return;
      lastNotificationResponseIdRef.current = key;

      const actionId = response.actionIdentifier;
      if (actionId === NOTIFICATION_ACTION.START_REST) {
        void startRestFromAck();
      } else if (actionId === NOTIFICATION_ACTION.START_FOCUS) {
        void startFocusFromAck();
      } else if (actionId === NOTIFICATION_ACTION.SKIP_REST) {
        void skipRest();
      } else if (actionId === NOTIFICATION_ACTION.SNOOZE_5) {
        void snooze5Min();
      }
    };

    void Notifications.getLastNotificationResponseAsync()
      .then(handleActionResponse)
      .catch(() => undefined);

    const sub = Notifications.addNotificationResponseReceivedListener(handleActionResponse);
    return () => sub.remove();
  }, [ready, skipRest, snooze5Min, startFocusFromAck, startRestFromAck]);

  const applyNewProfilesAndResync = useCallback(
    async (
      nextProfiles: FocusProfile[],
      nextSettings: AppSettings,
      startImmediately: boolean = false
    ) => {
      const target =
        nextProfiles.find((p) => p.isActive) ?? nextProfiles[0] ?? DEFAULT_PROFILES[0];
      const now = Date.now();
      const isDur = isDurationProfile(target);
      const anchorMs = isDur && startImmediately ? now : null;
      const win = resolveProfileWindow(target, now, anchorMs);
      const winSlots = win
        ? buildWindowSchedule(target, win.windowStartAt, win.windowEndAt).slots
        : [];
      const wKey = isDur
        ? startImmediately
          ? getDurationWindowKey(target.id, now)
          : `${target.id}:dur:preview`
        : win
          ? getWindowKey(target.id, win.windowStartAt)
          : `${target.id}:none`;
      const sameWindow = !isDur && runtime?.windowKey === wKey;
      const prevMinutes = sameWindow ? runtime.completedFocusMinutesToday : 0;
      const prevCycles = sameWindow ? runtime.completedCyclesToday : 0;

      stopAlarmSound();
      await stopSpeech();
      setActiveAlarm(null);
      handledSlotsRef.current.clear();

      const nextRuntime = startImmediately
        ? buildStartedRuntime({
            profile: target,
            win,
            slots: winSlots,
            windowKey: wKey,
            nowMs: now,
            sessionStartedAt: isDur ? now : null,
            completedFocusMinutesToday: prevMinutes,
            completedCyclesToday: prevCycles,
          })
        : buildInactiveRuntime(target.id, wKey, prevMinutes, prevCycles);

      setRuntime(nextRuntime);
      await saveRuntimeState(nextRuntime);
      await syncNotifications(
        target,
        winSlots,
        nextSettings,
        nextRuntime.shiftOffsetMs,
        isRuntimeHalted(nextRuntime)
      );
    },
    [runtime, syncNotifications]
  );

  const setTimerMode = useCallback(
    async (mode: TimerMode) => {
      if (mode === timerMode) return;
      stopAlarmSound();
      await stopSpeech();
      setActiveAlarm(null);
      handledSlotsRef.current.clear();

      const now = Date.now();
      if (mode === 'individual') {
        if (!isRuntimeHalted(runtime) || runtime?.phase === 'paused' || runtime?.pendingAckType !== null) {
          const inactive = buildInactiveRuntime(
            activeProfile.id,
            windowKey,
            runtime?.windowKey === windowKey ? runtime.completedFocusMinutesToday : 0,
            runtime?.windowKey === windowKey ? runtime.completedCyclesToday : 0
          );
          setRuntime(inactive);
          await saveRuntimeState(inactive);
        }
        const normalized = normalizeIndividualForDate(individualTimer, now);
        setIndividualTimer(normalized);
        await saveIndividualTimerState(normalized);
        await cancelAllScheduledAlarms();
        setTimerModeState('individual');
        await saveTimerMode('individual');
        return;
      }

      if (
        individualTimer.status === 'running' ||
        individualTimer.status === 'paused' ||
        individualTimer.status === 'completed'
      ) {
        const resetInd: IndividualTimerState = {
          ...normalizeIndividualForDate(individualTimer, now),
          status: 'idle',
          startedAt: null,
          endAt: null,
          pausedAt: null,
        };
        setIndividualTimer(resetInd);
        await saveIndividualTimerState(resetInd);
      }
      await cancelAllScheduledAlarms();
      setTimerModeState('profile');
      await saveTimerMode('profile');
    },
    [activeProfile.id, individualTimer, runtime, timerMode, windowKey]
  );

  const setIndividualDuration = useCallback(
    async (minutes: number) => {
      if (individualTimer.status === 'running' || individualTimer.status === 'paused') {
        return;
      }
      const clamped = Math.max(1, Math.min(720, Math.round(minutes)));
      const normalized = normalizeIndividualForDate(individualTimer, Date.now());
      const next: IndividualTimerState = {
        ...normalized,
        durationMinutes: clamped,
        status: 'idle',
        startedAt: null,
        endAt: null,
        pausedAt: null,
      };
      setIndividualTimer(next);
      await saveIndividualTimerState(next);
    },
    [individualTimer]
  );

  const startIndividualTimer = useCallback(
    async (overrideMinutes?: number) => {
      stopAlarmSound();
      await stopSpeech();
      setActiveAlarm(null);
      handledSlotsRef.current.clear();

      const now = Date.now();
      const mins =
        overrideMinutes !== undefined
          ? Math.max(1, Math.min(720, Math.round(overrideMinutes)))
          : individualTimer.durationMinutes;
      const endAt = now + mins * 60_000;

      if (timerMode !== 'individual') {
        if (!isRuntimeHalted(runtime) || runtime?.phase === 'paused' || runtime?.pendingAckType !== null) {
          const inactive = buildInactiveRuntime(
            activeProfile.id,
            windowKey,
            runtime?.windowKey === windowKey ? runtime.completedFocusMinutesToday : 0,
            runtime?.windowKey === windowKey ? runtime.completedCyclesToday : 0
          );
          setRuntime(inactive);
          await saveRuntimeState(inactive);
        }
        setTimerModeState('individual');
        await saveTimerMode('individual');
      }

      const normalized = normalizeIndividualForDate(individualTimer, now);
      const next: IndividualTimerState = {
        ...normalized,
        durationMinutes: mins,
        status: 'running',
        startedAt: now,
        endAt,
        pausedAt: null,
      };
      setIndividualTimer(next);
      await saveIndividualTimerState(next);
      await scheduleIndividualTimerAlarm({
        durationMinutes: mins,
        triggerAt: endAt,
        settings,
        nowMs: now,
      });
    },
    [activeProfile.id, individualTimer, runtime, settings, timerMode, windowKey]
  );

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      if (patch.themeMode) {
        setThemeMode(patch.themeMode);
      }
      setSettingsUpdatedAt(Date.now());
      await saveSettings(next);
      await setupNotificationChannelsAndCategories(next.language);
      notifyDataMutated();
      if (timerMode === 'individual') {
        if (individualTimer.status === 'running' && individualTimer.endAt !== null) {
          await scheduleIndividualTimerAlarm({
            durationMinutes: individualTimer.durationMinutes,
            triggerAt: individualTimer.endAt,
            settings: next,
          });
        } else {
          await cancelAllScheduledAlarms();
        }
        return;
      }
      await syncNotifications(
        activeProfile,
        slots,
        next,
        runtime?.shiftOffsetMs ?? 0,
        isRuntimeHalted(runtime)
      );
    },
    [
      activeProfile,
      individualTimer,
      notifyDataMutated,
      runtime,
      setThemeMode,
      settings,
      slots,
      syncNotifications,
      timerMode,
    ]
  );

  const saveProfile = useCallback(
    async (profile: FocusProfile, startImmediately: boolean = false) => {
      const stampedProfile: FocusProfile = {
        ...profile,
        updatedAt: Date.now(),
      };
      const exists = profiles.some((p) => p.id === stampedProfile.id);
      let next = exists
        ? profiles.map((p) => (p.id === stampedProfile.id ? stampedProfile : p))
        : [...profiles, stampedProfile];
      if (stampedProfile.isActive) {
        next = next.map((p) => ({ ...p, isActive: p.id === stampedProfile.id }));
      }
      setProfiles(next);
      await saveProfiles(next);
      notifyDataMutated();

      const affectsRunningActive = stampedProfile.isActive || stampedProfile.id === activeProfile.id || startImmediately;
      if (!affectsRunningActive) {
        return;
      }

      if (timerMode === 'individual') {
        const resetInd: IndividualTimerState = {
          ...normalizeIndividualForDate(individualTimer, Date.now()),
          status: 'idle',
          startedAt: null,
          endAt: null,
          pausedAt: null,
        };
        setIndividualTimer(resetInd);
        await saveIndividualTimerState(resetInd);
        setTimerModeState('profile');
        await saveTimerMode('profile');
      }
      await applyNewProfilesAndResync(next, settings, startImmediately);
    },
    [
      activeProfile.id,
      applyNewProfilesAndResync,
      individualTimer,
      notifyDataMutated,
      profiles,
      settings,
      timerMode,
    ]
  );

  const setActiveProfileId = useCallback(
    async (id: string) => {
      const now = Date.now();
      const next = profiles.map((p) => ({
        ...p,
        isActive: p.id === id,
        updatedAt: p.id === id ? now : p.updatedAt,
      }));
      setProfiles(next);
      await saveProfiles(next);
      notifyDataMutated();
      if (timerMode === 'individual') {
        const resetInd: IndividualTimerState = {
          ...normalizeIndividualForDate(individualTimer, now),
          status: 'idle',
          startedAt: null,
          endAt: null,
          pausedAt: null,
        };
        setIndividualTimer(resetInd);
        await saveIndividualTimerState(resetInd);
        setTimerModeState('profile');
        await saveTimerMode('profile');
      }
      await applyNewProfilesAndResync(next, settings);
    },
    [
      applyNewProfilesAndResync,
      individualTimer,
      notifyDataMutated,
      profiles,
      settings,
      timerMode,
    ]
  );

  const selectStarterProfile = useCallback(
    async (id: string) => {
      const now = Date.now();
      const [persisted, persistedDeleted] = await Promise.all([
        loadProfiles(),
        loadDeletedProfileIds(),
      ]);
      const baseProfiles = persisted.length > 0 ? persisted : profiles;
      const nextDeleted = { ...persistedDeleted };
      if (nextDeleted[id]) {
        delete nextDeleted[id];
        setDeletedProfileIds(nextDeleted);
        await saveDeletedProfileIds(nextDeleted);
      }
      const { profiles: withStarters } = mergeMissingStarterProfiles(baseProfiles, nextDeleted);
      const next = withStarters.map((p) => ({
        ...p,
        isActive: p.id === id,
        updatedAt: p.id === id ? now : p.updatedAt,
      }));
      setProfiles(next);
      await saveProfiles(next);
      notifyDataMutated();
      if (timerMode === 'individual') {
        const resetInd: IndividualTimerState = {
          ...normalizeIndividualForDate(individualTimer, now),
          status: 'idle',
          startedAt: null,
          endAt: null,
          pausedAt: null,
        };
        setIndividualTimer(resetInd);
        await saveIndividualTimerState(resetInd);
        setTimerModeState('profile');
        await saveTimerMode('profile');
      }
      await applyNewProfilesAndResync(next, settings, false);
    },
    [
      applyNewProfilesAndResync,
      individualTimer,
      notifyDataMutated,
      profiles,
      settings,
      timerMode,
    ]
  );

  const deleteProfile = useCallback(
    async (id: string) => {
      if (profiles.length <= 1) return;
      const now = Date.now();
      const deletedWasActive = activeProfile.id === id;
      const filtered = profiles.filter((p) => p.id !== id);
      const hasActive = filtered.some((p) => p.isActive);
      const next = hasActive
        ? filtered
        : filtered.map((p, idx) => ({ ...p, isActive: idx === 0, updatedAt: now }));
      const nextDeleted = { ...deletedProfileIds, [id]: now };
      setDeletedProfileIds(nextDeleted);
      await saveDeletedProfileIds(nextDeleted);
      setProfiles(next);
      await saveProfiles(next);
      notifyDataMutated();
      if (deletedWasActive) {
        await applyNewProfilesAndResync(next, settings);
      }
    },
    [
      activeProfile.id,
      applyNewProfilesAndResync,
      deletedProfileIds,
      notifyDataMutated,
      profiles,
      settings,
    ]
  );

  const dismissAlarmModal = useCallback(() => {
    stopAlarmSound();
    void stopSpeech();
    setActiveAlarm(null);
  }, []);

  const testAlarm = useCallback(async () => {
    if (timerMode === 'individual') {
      await triggerAlarm(
        {
          type: 'individual_complete',
          slotIndex: 0,
          cumulativeFocusMinutes: individualTimer.durationMinutes,
          restMinutes: 0,
          triggeredAt: Date.now(),
        },
        settings
      );
      return;
    }

    const sampleCumulative =
      (runtime?.completedFocusMinutesToday ?? 0) + activeProfile.focusMinutes;
    await triggerAlarm(
      {
        type: 'focus_complete',
        slotIndex: runtime?.currentSlotIndex ?? 0,
        cumulativeFocusMinutes: sampleCumulative,
        restMinutes: activeProfile.restMinutes,
        triggeredAt: Date.now(),
      },
      settings
    );
  }, [
    activeProfile.focusMinutes,
    activeProfile.restMinutes,
    individualTimer.durationMinutes,
    runtime,
    settings,
    timerMode,
    triggerAlarm,
  ]);

  const bumpStatsRevision = useCallback(() => {
    setStatsRevision((v) => v + 1);
    notifyDataMutated();
  }, [notifyDataMutated]);

  const markSessionsCleared = useCallback(async () => {
    const ts = Date.now();
    setSessionsClearedAt(ts);
    await saveSessionsClearedAt(ts);
    setStatsRevision((v) => v + 1);
    notifyDataMutated();
  }, [notifyDataMutated]);

  const applyExternalSnapshot = useCallback(
    async (params: {
      settings: AppSettings;
      profiles: FocusProfile[];
      sessions: FocusSessionLog[];
      deletedProfileIds?: Record<string, number>;
      sessionsClearedAt?: number;
      sessionMode: 'merge' | 'replace';
    }) => {
      const safeProfiles =
        params.profiles.length > 0 ? params.profiles : DEFAULT_PROFILES;
      setSettings(params.settings);
      setThemeMode(params.settings.themeMode);
      await saveSettings(params.settings);
      await setupNotificationChannelsAndCategories(params.settings.language);

      setProfiles(safeProfiles);
      await saveProfiles(safeProfiles);

      if (params.deletedProfileIds) {
        setDeletedProfileIds(params.deletedProfileIds);
        await saveDeletedProfileIds(params.deletedProfileIds);
      }

      if (typeof params.sessionsClearedAt === 'number' && params.sessionsClearedAt > sessionsClearedAt) {
        setSessionsClearedAt(params.sessionsClearedAt);
        await saveSessionsClearedAt(params.sessionsClearedAt);
      }

      if (params.sessionMode === 'replace') {
        await replaceAllSessionLogs(params.sessions);
      } else {
        await upsertSessionLogs(params.sessions);
      }

      setStatsRevision((v) => v + 1);
      await applyNewProfilesAndResync(safeProfiles, params.settings, false);
    },
    [applyNewProfilesAndResync, sessionsClearedAt, setThemeMode]
  );

  const hasMissingPermissions =
    Platform.OS !== 'web' &&
    (!notificationsGranted || (Platform.OS === 'android' && !exactAlarmGranted));

  const shift = runtime?.shiftOffsetMs ?? 0;
  const currentSlot =
    timerMode === 'profile' && runtime ? (slots[runtime.currentSlotIndex] ?? null) : null;

  let phase: TimerPhase = runtime?.phase ?? 'inactive';
  let remainingMs = 0;
  let progress = 0;
  let nextAlarmAt: number | null = null;

  if (timerMode === 'individual') {
    if (
      individualTimer.status === 'running' &&
      individualTimer.startedAt !== null &&
      individualTimer.endAt !== null
    ) {
      phase = 'focusing';
      const total = Math.max(1, individualTimer.endAt - individualTimer.startedAt);
      remainingMs = Math.max(0, individualTimer.endAt - nowMs);
      progress = Math.min(1, Math.max(0, (nowMs - individualTimer.startedAt) / total));
      nextAlarmAt = individualTimer.endAt;
    } else if (
      individualTimer.status === 'paused' &&
      individualTimer.startedAt !== null &&
      individualTimer.endAt !== null &&
      individualTimer.pausedAt !== null
    ) {
      phase = 'paused';
      const total = Math.max(1, individualTimer.endAt - individualTimer.startedAt);
      remainingMs = Math.max(0, individualTimer.endAt - individualTimer.pausedAt);
      progress = Math.min(
        1,
        Math.max(0, (individualTimer.pausedAt - individualTimer.startedAt) / total)
      );
    } else if (individualTimer.status === 'completed') {
      phase = 'completed_range';
      remainingMs = 0;
      progress = 1;
    } else {
      phase = 'inactive';
      remainingMs = Math.max(1, individualTimer.durationMinutes) * 60_000;
      progress = 0;
    }
  } else if (currentSlot && (phase === 'focusing' || phase === 'resting' || phase === 'paused')) {
    const refNow = runtime?.pausedAt ?? nowMs;
    const startAt = currentSlot.startAt + shift;
    const endAt = currentSlot.endAt + shift;
    const total = Math.max(1, endAt - startAt);
    remainingMs = Math.max(0, endAt - refNow);
    progress = Math.min(1, Math.max(0, (refNow - startAt) / total));
    if (phase !== 'paused') {
      nextAlarmAt = endAt;
    }
  } else if (phase === 'outside_range' && resolvedWindow) {
    remainingMs = Math.max(0, resolvedWindow.windowStartAt - nowMs);
  } else if (phase === 'inactive') {
    remainingMs = Math.max(1, activeProfile.focusMinutes) * 60_000;
  }

  const todayKey = getLocalDateKey(nowMs);
  const todayFocusMinutes =
    timerMode === 'individual'
      ? individualTimer.dateKey === todayKey
        ? individualTimer.completedFocusMinutesToday
        : 0
      : (runtime?.completedFocusMinutesToday ?? 0);
  const completedCyclesToday =
    timerMode === 'individual'
      ? individualTimer.dateKey === todayKey
        ? individualTimer.completedCyclesToday
        : 0
      : (runtime?.completedCyclesToday ?? 0);

  const value: FocusContextValue = {
    ready,
    nowMs,
    settings,
    t: translations[settings.language],
    timerMode,
    individualTimer,
    profiles,
    activeProfile,
    slots,
    windowStartAt: resolvedWindow?.windowStartAt ?? null,
    windowEndAt: resolvedWindow?.windowEndAt ?? null,
    isActiveDay: resolvedWindow?.isActiveDay ?? false,
    phase,
    currentSlot,
    remainingMs,
    progress,
    todayFocusMinutes,
    completedCyclesToday,
    nextAlarmAt,
    activeAlarm,
    statsRevision,
    notificationsGranted,
    exactAlarmGranted,
    hasMissingPermissions,
    guideVisible,
    openGuide,
    closeGuide,
    setNotificationsGrantedState: setNotificationsGranted,
    setExactAlarmGrantedState: setExactAlarmGranted,
    refreshPermissions,
    requestNotificationsWithSync,
    requestExactAlarmWithSync,
    updateSettings,
    setTimerMode,
    setIndividualDuration,
    startIndividualTimer,
    saveProfile,
    setActiveProfileId,
    selectStarterProfile,
    deleteProfile,
    startFocus,
    stopFocus,
    pauseTimer,
    resumeTimer,
    startRestFromAck,
    startFocusFromAck,
    skipRest,
    snooze5Min,
    resetDay,
    dismissAlarmModal,
    testAlarm,
    bumpStatsRevision,
    markSessionsCleared,
    localMutationVersion,
    deletedProfileIds,
    sessionsClearedAt,
    settingsUpdatedAt,
    notifyDataMutated,
    applyExternalSnapshot,
  };

  return <FocusContext.Provider value={value}>{children}</FocusContext.Provider>;
}

export function useFocus(): FocusContextValue {
  const ctx = useContext(FocusContext);
  if (!ctx) {
    throw new Error('useFocus must be used inside FocusProvider');
  }
  return ctx;
}
