import * as Notifications from 'expo-notifications';
import {
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import {
  buildFocusDoneMessage,
  buildIndividualDoneMessage,
  buildRangeDoneMessage,
  buildRestDoneMessage,
  normalizeEnglishSpeechText,
  translations,
} from '@/i18n/translations';
import type { AlarmEvent, AppLanguage, AppSettings, FocusProfile, TimelineSlot } from '@/types/focus';

export const NOTIFICATION_CATEGORY = {
  FOCUS_COMPLETE: 'focus_complete_actions',
  REST_COMPLETE: 'rest_complete_actions',
} as const;

export const NOTIFICATION_ACTION = {
  START_REST: 'START_REST',
  SKIP_REST: 'SKIP_REST',
  SNOOZE_5: 'SNOOZE_5',
  START_FOCUS: 'START_FOCUS',
} as const;

const CHANNELS = {
  CHIME_FOCUS: 'focus_chime_v1',
  CHIME_REST: 'rest_chime_v1',
  VOICE_FOCUS_BN: 'focus_voice_bn_v1',
  VOICE_REST_BN: 'rest_voice_bn_v1',
  VOICE_FOCUS_EN: 'focus_voice_en_v1',
  VOICE_REST_EN: 'rest_voice_en_v1',
  TTS_ONLY: 'focus_tts_v1',
  SILENT: 'focus_silent_v1',
} as const;

const INDIVIDUAL_NOTIFICATION_ID = 'individual:active';

export function getSlotNotificationId(profileId: string, slotIndex: number): string {
  return `slot:${profileId}:${slotIndex}`;
}

const MAX_SCHEDULED_NOTIFICATIONS = 56; // Safe buffer below iOS 64-notification cap

export function configureForegroundNotificationHandler(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false, // Foreground playback handled by sound-service + speech-service
      shouldSetBadge: false,
    }),
  });
}

export async function setupNotificationChannelsAndCategories(
  lang: AppLanguage
): Promise<void> {
  if (Platform.OS === 'web') return;
  const t = translations[lang].notifications;

  if (Platform.OS === 'android') {
    const baseConfig = {
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 200, 250],
      lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
    };

    try {
      await Promise.all([
        Notifications.setNotificationChannelAsync(CHANNELS.CHIME_FOCUS, {
          ...baseConfig,
          name: t.channelChimeFocus,
          sound: 'focus_chime.wav',
        }),
        Notifications.setNotificationChannelAsync(CHANNELS.CHIME_REST, {
          ...baseConfig,
          name: t.channelChimeRest,
          sound: 'rest_chime.wav',
        }),
        Notifications.setNotificationChannelAsync(CHANNELS.VOICE_FOCUS_BN, {
          ...baseConfig,
          name: `${t.channelVoiceFocus} (BN)`,
          sound: 'focus_voice_bn.wav',
        }),
        Notifications.setNotificationChannelAsync(CHANNELS.VOICE_REST_BN, {
          ...baseConfig,
          name: `${t.channelVoiceRest} (BN)`,
          sound: 'rest_voice_bn.wav',
        }),
        Notifications.setNotificationChannelAsync(CHANNELS.VOICE_FOCUS_EN, {
          ...baseConfig,
          name: `${t.channelVoiceFocus} (EN)`,
          sound: 'focus_voice_en.wav',
        }),
        Notifications.setNotificationChannelAsync(CHANNELS.VOICE_REST_EN, {
          ...baseConfig,
          name: `${t.channelVoiceRest} (EN)`,
          sound: 'rest_voice_en.wav',
        }),
        Notifications.setNotificationChannelAsync(CHANNELS.TTS_ONLY, {
          ...baseConfig,
          name: `${t.channelVoiceFocus} (TTS)`,
          sound: null,
        }),
        Notifications.setNotificationChannelAsync(CHANNELS.SILENT, {
          name: 'Silent Focus Alerts',
          importance: AndroidImportance.HIGH,
          sound: null,
          enableVibrate: false,
        }),
      ]);
    } catch (error) {
      if (__DEV__) {
        console.warn('[notifications] Failed to setup Android channels:', error);
      }
    }
  }

  try {
    await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORY.FOCUS_COMPLETE, [
      {
        identifier: NOTIFICATION_ACTION.START_REST,
        buttonTitle: t.actionStartRest,
        options: { opensAppToForeground: false },
      },
      {
        identifier: NOTIFICATION_ACTION.SNOOZE_5,
        buttonTitle: t.actionSnooze,
        options: { opensAppToForeground: false },
      },
      {
        identifier: NOTIFICATION_ACTION.SKIP_REST,
        buttonTitle: t.actionSkipRest,
        options: { opensAppToForeground: false },
      },
    ]);

    await Notifications.setNotificationCategoryAsync(NOTIFICATION_CATEGORY.REST_COMPLETE, [
      {
        identifier: NOTIFICATION_ACTION.START_FOCUS,
        buttonTitle: t.actionStartFocus,
        options: { opensAppToForeground: false },
      },
    ]);
  } catch (error) {
    if (__DEV__) {
      console.warn('[notifications] Failed to setup notification categories:', error);
    }
  }
}

export interface PermissionStatusSummary {
  notificationsGranted: boolean;
  exactAlarmGranted: boolean;
}

export interface ExactAlarmRequestResult {
  granted: boolean;
  reason?: 'not_declared' | 'settings_opened' | 'error';
}

export async function getNotificationPermissionStatus(): Promise<PermissionStatusSummary> {
  if (Platform.OS === 'web') {
    return { notificationsGranted: false, exactAlarmGranted: false };
  }

  const current = await Notifications.getPermissionsAsync();
  let exactAlarmGranted = true;
  if (Platform.OS === 'android') {
    try {
      const exactStatus = await Notifications.getExactAlarmPermissionsAsync();
      exactAlarmGranted = exactStatus.granted;
    } catch {
      exactAlarmGranted = true;
    }
  }

  return {
    notificationsGranted: current.granted,
    exactAlarmGranted,
  };
}

export async function requestNotificationPermission(
  openSettingsIfBlocked: boolean = true
): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;

  const requested = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  if (requested.granted) return true;

  // If the OS won't show the prompt again, optionally take the user to App Settings
  if (openSettingsIfBlocked && !requested.canAskAgain) {
    await Linking.openSettings();
  }
  return false;
}

export async function requestExactAlarmPermission(): Promise<ExactAlarmRequestResult> {
  if (Platform.OS !== 'android') return { granted: true };

  try {
    const current = await Notifications.getExactAlarmPermissionsAsync();
    if (current.granted) {
      return { granted: true };
    }

    const res = await Notifications.requestExactAlarmPermissionsAsync();
    return { granted: res.granted };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('SCHEDULE_EXACT_ALARM') || message.includes('not declare')) {
      return { granted: false, reason: 'not_declared' };
    }

    // Fallback to App Info settings if the OEM rejects the direct exact-alarm intent
    try {
      await Linking.openSettings();
      return { granted: false, reason: 'settings_opened' };
    } catch {
      return { granted: false, reason: 'error' };
    }
  }
}

function getSoundAndChannel(
  kind: 'focus' | 'rest',
  settings: AppSettings
): { channelId: string; sound: string | boolean; ttsDelayMs: number } {
  if (!settings.soundEnabled && !settings.voiceEnabled) {
    return { channelId: CHANNELS.SILENT, sound: false, ttsDelayMs: 0 };
  }

  if (Platform.OS === 'android') {
    if (settings.voiceEnabled) {
      if (settings.soundEnabled) {
        return kind === 'focus'
          ? { channelId: CHANNELS.CHIME_FOCUS, sound: 'focus_chime.wav', ttsDelayMs: 1500 }
          : { channelId: CHANNELS.CHIME_REST, sound: 'rest_chime.wav', ttsDelayMs: 1500 };
      }
      return {
        channelId: settings.vibrationEnabled ? CHANNELS.TTS_ONLY : CHANNELS.SILENT,
        sound: false,
        ttsDelayMs: 0,
      };
    }

    return kind === 'focus'
      ? { channelId: CHANNELS.CHIME_FOCUS, sound: 'focus_chime.wav', ttsDelayMs: 0 }
      : { channelId: CHANNELS.CHIME_REST, sound: 'rest_chime.wav', ttsDelayMs: 0 };
  }

  if (settings.voiceEnabled) {
    if (settings.language === 'bn') {
      return kind === 'focus'
        ? { channelId: CHANNELS.VOICE_FOCUS_BN, sound: 'focus_voice_bn.wav', ttsDelayMs: 0 }
        : { channelId: CHANNELS.VOICE_REST_BN, sound: 'rest_voice_bn.wav', ttsDelayMs: 0 };
    }
    return kind === 'focus'
      ? { channelId: CHANNELS.VOICE_FOCUS_EN, sound: 'focus_voice_en.wav', ttsDelayMs: 0 }
      : { channelId: CHANNELS.VOICE_REST_EN, sound: 'rest_voice_en.wav', ttsDelayMs: 0 };
  }
  return kind === 'focus'
    ? { channelId: CHANNELS.CHIME_FOCUS, sound: 'focus_chime.wav', ttsDelayMs: 0 }
    : { channelId: CHANNELS.CHIME_REST, sound: 'rest_chime.wav', ttsDelayMs: 0 };
}

function buildTtsPayload(
  bnBody: string,
  enBody: string,
  settings: AppSettings,
  ttsDelayMs: number
) {
  const normalizedEn = normalizeEnglishSpeechText(enBody);
  return {
    voiceEnabled: settings.voiceEnabled,
    speakText: settings.language === 'bn' ? bnBody : normalizedEn,
    speakLang: settings.language,
    speakFallbackEn: normalizedEn,
    ttsDelayMs,
  };
}

export async function cancelAllScheduledAlarms(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    if (__DEV__) {
      console.warn('[notifications] Failed to cancel scheduled alarms:', error);
    }
  }
}

export async function cancelScheduledNotificationById(identifier: string): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(identifier);
  } catch (error) {
    if (__DEV__) {
      console.warn('[notifications] Failed to cancel notification by id:', error);
    }
  }
}

async function scheduleDateNotificationWithFallback(params: {
  identifier?: string;
  content: Notifications.NotificationContentInput;
  date: Date;
  channelId: string;
}): Promise<boolean> {
  const { identifier, content, date, channelId } = params;
  try {
    await Notifications.scheduleNotificationAsync({
      identifier,
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date,
        channelId,
        delivery: 'alarmClock',
      },
    });
    return true;
  } catch (error) {
    if (__DEV__) {
      console.warn('[notifications] alarmClock scheduling failed, retrying bestEffort:', error);
    }
    try {
      await Notifications.scheduleNotificationAsync({
        identifier,
        content,
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date,
          channelId,
          delivery: 'bestEffort',
        },
      });
      return true;
    } catch (fallbackError) {
      if (__DEV__) {
        console.warn('[notifications] Failed to schedule notification:', fallbackError);
      }
      return false;
    }
  }
}

export interface ScheduledAlarmDiagnostics {
  count: number;
  nextTriggerAt: number | null;
}

export async function getScheduledAlarmDiagnostics(): Promise<ScheduledAlarmDiagnostics> {
  if (Platform.OS === 'web') return { count: 0, nextTriggerAt: null };
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    let nextTriggerAt: number | null = null;
    for (const item of scheduled) {
      const trigger = item.trigger as { value?: number; date?: number } | null;
      const candidate =
        typeof trigger?.value === 'number'
          ? trigger.value
          : typeof trigger?.date === 'number'
            ? trigger.date
            : null;
      if (candidate !== null && (nextTriggerAt === null || candidate < nextTriggerAt)) {
        nextTriggerAt = candidate;
      }
    }
    return { count: scheduled.length, nextTriggerAt };
  } catch {
    return { count: 0, nextTriggerAt: null };
  }
}

export async function scheduleWindowAlarms(params: {
  profile: FocusProfile;
  slots: TimelineSlot[];
  settings: AppSettings;
  shiftOffsetMs?: number;
  nowMs?: number;
}): Promise<number> {
  if (Platform.OS === 'web') return 0;

  const { profile, slots, settings, shiftOffsetMs = 0, nowMs = Date.now() } = params;
  await setupNotificationChannelsAndCategories(settings.language);
  await cancelAllScheduledAlarms();

  if (!profile.isActive || slots.length === 0) return 0;

  const { notificationsGranted } = await getNotificationPermissionStatus();
  if (!notificationsGranted) return 0;

  const futureSlots = slots.filter((slot) => slot.endAt + shiftOffsetMs > nowMs + 1500);
  const toSchedule = futureSlots.slice(0, MAX_SCHEDULED_NOTIFICATIONS);
  const lastSlot = slots[slots.length - 1];

  let scheduledCount = 0;

  for (const slot of toSchedule) {
    const triggerAt = slot.endAt + shiftOffsetMs;
    const isFinalSlot = slot.index === lastSlot.index;

    let msg: { title: string; body: string };
    let bnMsg: { title: string; body: string };
    let enMsg: { title: string; body: string };
    if (isFinalSlot) {
      bnMsg = buildRangeDoneMessage(slot.cumulativeFocusMinutes, 'bn');
      enMsg = buildRangeDoneMessage(slot.cumulativeFocusMinutes, 'en');
      msg = settings.language === 'bn' ? bnMsg : enMsg;
    } else if (slot.type === 'focus') {
      bnMsg = buildFocusDoneMessage(slot.cumulativeFocusMinutes, profile.restMinutes, 'bn');
      enMsg = buildFocusDoneMessage(slot.cumulativeFocusMinutes, profile.restMinutes, 'en');
      msg = settings.language === 'bn' ? bnMsg : enMsg;
    } else {
      bnMsg = buildRestDoneMessage('bn');
      enMsg = buildRestDoneMessage('en');
      msg = settings.language === 'bn' ? bnMsg : enMsg;
    }

    const { channelId, sound, ttsDelayMs } = getSoundAndChannel(
      slot.type === 'focus' ? 'focus' : 'rest',
      settings
    );

    const categoryIdentifier =
      isFinalSlot
        ? undefined
        : slot.type === 'focus' && profile.restMinutes > 0
          ? NOTIFICATION_CATEGORY.FOCUS_COMPLETE
          : NOTIFICATION_CATEGORY.REST_COMPLETE;

    const scheduled = await scheduleDateNotificationWithFallback({
      identifier: getSlotNotificationId(profile.id, slot.index),
      content: {
        title: msg.title,
        body: msg.body,
        sound: Platform.OS === 'ios' ? sound : undefined,
        categoryIdentifier,
        data: {
          slotIndex: slot.index,
          slotType: slot.type,
          isFinalSlot,
          cumulativeFocusMinutes: slot.cumulativeFocusMinutes,
          profileId: profile.id,
          ...buildTtsPayload(bnMsg.body, enMsg.body, settings, ttsDelayMs),
        },
      },
      date: new Date(triggerAt),
      channelId,
    });
    if (scheduled) {
      scheduledCount += 1;
    }

    // In Manual Mode, only schedule the next immediate transition because later times depend on user ack
    if (!settings.autoContinue) {
      break;
    }
  }

  return scheduledCount;
}

export async function scheduleIndividualTimerAlarm(params: {
  durationMinutes: number;
  triggerAt: number;
  settings: AppSettings;
  nowMs?: number;
}): Promise<number> {
  if (Platform.OS === 'web') return 0;

  const { durationMinutes, triggerAt, settings, nowMs = Date.now() } = params;
  await setupNotificationChannelsAndCategories(settings.language);
  await cancelAllScheduledAlarms();

  if (triggerAt <= nowMs + 1000) return 0;

  const { notificationsGranted } = await getNotificationPermissionStatus();
  if (!notificationsGranted) return 0;

  const bnMsg = buildIndividualDoneMessage(durationMinutes, 'bn');
  const enMsg = buildIndividualDoneMessage(durationMinutes, 'en');
  const msg = settings.language === 'bn' ? bnMsg : enMsg;
  const { channelId, sound, ttsDelayMs } = getSoundAndChannel('focus', settings);

  const scheduled = await scheduleDateNotificationWithFallback({
    identifier: INDIVIDUAL_NOTIFICATION_ID,
    content: {
      title: msg.title,
      body: msg.body,
      sound: Platform.OS === 'ios' ? sound : undefined,
      categoryIdentifier: undefined,
      data: {
        slotIndex: 0,
        slotType: 'focus',
        isFinalSlot: true,
        isIndividualTimer: true,
        cumulativeFocusMinutes: durationMinutes,
        profileId: 'individual-timer',
        ...buildTtsPayload(bnMsg.body, enMsg.body, settings, ttsDelayMs),
      },
    },
    date: new Date(triggerAt),
    channelId,
  });

  return scheduled ? 1 : 0;
}

export async function presentForegroundCompletionNotification(params: {
  event: AlarmEvent;
  settings: AppSettings;
  showActions: boolean;
}): Promise<void> {
  if (Platform.OS === 'web') return;
  const { event, settings, showActions } = params;

  const { notificationsGranted } = await getNotificationPermissionStatus();
  if (!notificationsGranted) return;

  let msg: { title: string; body: string };
  let categoryIdentifier: string | undefined;

  if (event.type === 'range_complete') {
    msg = buildRangeDoneMessage(event.cumulativeFocusMinutes, settings.language);
  } else if (event.type === 'individual_complete') {
    msg = buildIndividualDoneMessage(event.cumulativeFocusMinutes, settings.language);
  } else if (event.type === 'focus_complete') {
    msg = buildFocusDoneMessage(event.cumulativeFocusMinutes, event.restMinutes, settings.language);
    if (showActions) {
      categoryIdentifier =
        event.restMinutes > 0
          ? NOTIFICATION_CATEGORY.FOCUS_COMPLETE
          : NOTIFICATION_CATEGORY.REST_COMPLETE;
    }
  } else {
    msg = buildRestDoneMessage(settings.language);
    if (showActions) {
      categoryIdentifier = NOTIFICATION_CATEGORY.REST_COMPLETE;
    }
  }

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: msg.title,
        body: msg.body,
        sound: false,
        categoryIdentifier,
        data: {
          slotIndex: event.slotIndex,
          slotType: event.type === 'rest_complete' ? 'rest' : 'focus',
          isForegroundAlert: true,
          voiceEnabled: false,
        },
      },
      trigger:
        Platform.OS === 'android'
          ? { channelId: CHANNELS.SILENT }
          : null,
    });
  } catch (error) {
    if (__DEV__) {
      console.warn('[notifications] Failed to post foreground notification:', error);
    }
  }
}
