import type { AppLanguage } from '@/types/focus';

export interface TranslationStrings {
  appName: string;
  tabs: {
    today: string;
    schedule: string;
    stats: string;
    settings: string;
  };
  phases: {
    inactive: string;
    outside_range: string;
    focusing: string;
    resting: string;
    paused: string;
    awaiting_rest_ack: string;
    awaiting_focus_ack: string;
    completed_range: string;
  };
  today: {
    timeRange: string;
    durationHeader: string;
    durationReady: string;
    durationAnytime: string;
    todayTotalFocus: string;
    cyclesCompleted: string;
    nextAlarmAt: string;
    startsAt: string;
    readyInRange: string;
    noActiveDay: string;
    timelineTitle: string;
    showAllSlots: string;
    showFewerSlots: string;
    focusLabel: string;
    restLabel: string;
    actions: {
      pause: string;
      resume: string;
      startRest: string;
      startFocus: string;
      stopFocus: string;
      createCustom: string;
      skipRest: string;
      snooze5: string;
      resetDay: string;
      testAlarm: string;
    };
    permissionPromptTitle: string;
    permissionPromptBody: string;
    permissionPromptAllow: string;
    permissionPromptContinue: string;
    alarmModal: {
      focusDoneTitle: string;
      restDoneTitle: string;
      rangeDoneTitle: string;
      individualDoneTitle: string;
      dismiss: string;
    };
    individualTimer: {
      chipLabel: string;
      headerSubtitle: string;
      durationTitle: string;
      noRestHint: string;
      readySubtitle: string;
      completedPhase: string;
      completedSubtitle: string;
      startButton: string;
      stopButton: string;
      sessionName: string;
      sessionTitle: string;
      invalidDuration: string;
    };
  };
  schedule: {
    title: string;
    profilesTitle: string;
    addProfile: string;
    newProfileDefault: string;
    profileName: string;
    deleteProfile: string;
    deleteConfirmTitle: string;
    deleteConfirmBody: string;
    dashboardActiveBadge: string;
    unsavedNewBadge: string;
    unsavedChangesBadge: string;
    savedBadge: string;
    unsavedDashboardHint: string;
    discardDraft: string;
    discardConfirmTitle: string;
    discardConfirmBody: string;
    discardConfirmAction: string;
    scheduleModeTitle: string;
    modeTimeRange: string;
    modeDuration: string;
    durationSessionTitle: string;
    durationHoursLabel: string;
    durationMinutesLabel: string;
    durationNoScheduleHint: string;
    summaryNetFocus: string;
    summaryWithBreaks: string;
    durationValidationError: string;
    timeRangeTitle: string;
    startTime: string;
    endTime: string;
    overnightHint: string;
    focusIntervalTitle: string;
    restDurationTitle: string;
    customMinutes: string;
    minutesUnit: string;
    activeDaysTitle: string;
    daysShort: string[];
    settingsTitle: string;
    languageLabel: string;
    autoContinueLabel: string;
    autoContinueDesc: string;
    soundLabel: string;
    voiceLabel: string;
    voiceDesc: string;
    vibrationLabel: string;
    saveButton: string;
    saveAndStartButton: string;
    savedToast: string;
    permissionsTitle: string;
    notificationsOk: string;
    notificationsMissing: string;
    exactAlarmOk: string;
    exactAlarmMissing: string;
    requestPermission: string;
    exactAlarmRebuildBody: string;
    openSettings: string;
    batteryTipTitle: string;
    batteryTipBody: string;
    openAppInfo: string;
    inlinePermissionWarn: string;
    validationError: string;
    done: string;
    appearanceTitle: string;
    focusAlarmsTitle: string;
    summaryWindow: string;
    summaryCycles: string;
  };
  stats: {
    title: string;
    todayFocus: string;
    weekFocus: string;
    totalCycles: string;
    streak: string;
    daysUnit: string;
    last7Days: string;
    recentSessions: string;
    emptyHistory: string;
    clearHistory: string;
    clearConfirmBody: string;
    cyclesWord: string;
  };
  notifications: {
    channelChimeFocus: string;
    channelChimeRest: string;
    channelVoiceFocus: string;
    channelVoiceRest: string;
    actionStartRest: string;
    actionSkipRest: string;
    actionSnooze: string;
    actionStartFocus: string;
  };
  common: {
    cancel: string;
    ok: string;
    done: string;
    retry: string;
    recommended: string;
    close: string;
  };
  theme: {
    label: string;
    system: string;
    light: string;
    dark: string;
  };
  auth: {
    welcomeTitle: string;
    welcomeSubtitle: string;
    featureSyncTitle: string;
    featureSyncDesc: string;
    featureBackupTitle: string;
    featureBackupDesc: string;
    featureOfflineTitle: string;
    featureOfflineDesc: string;
    continueGoogle: string;
    continueGuest: string;
    guestNote: string;
    accountSectionTitle: string;
    guestTitle: string;
    guestDesc: string;
    guestBadge: string;
    syncedBadge: string;
    syncingBadge: string;
    signInToSave: string;
    googleSignedInAs: string;
    syncNow: string;
    reconnectGoogle: string;
    reconnectNeededStatus: string;
    reconnectNeededBody: string;
    signOut: string;
    signOutConfirmTitle: string;
    signOutConfirmBody: string;
    deleteCloudBtn: string;
    deleteCloudConfirmTitle: string;
    deleteCloudConfirmBody: string;
    deleteCloudConfirmAction: string;
    deleteCloudSuccess: string;
    deleteCloudOffline: string;
    deleteCloudAuthRequired: string;
    deleteCloudFailed: string;
    syncStatusSynced: string;
    syncStatusSyncing: string;
    syncStatusPending: string;
    syncStatusOffline: string;
    syncStatusError: string;
    lastSynced: string;
    neverSynced: string;
    webUnsupported: string;
    configMissingTitle: string;
    configMissingBody: string;
    signInFailed: string;
    conflictTitle: string;
    conflictBody: string;
    mergeBoth: string;
    restoreFromGoogle: string;
    keepDeviceData: string;
    slideBadge1: string;
    slideTitle1: string;
    slideDesc1: string;
    slideBadge2: string;
    slideTitle2: string;
    slideDesc2: string;
    slideBadge3: string;
    slideTitle3: string;
    slideDesc3: string;
    slideBadge4: string;
    slideTitle4: string;
    slideDesc4: string;
    slideBadge5: string;
    slideTitle5: string;
    slideDesc5: string;
    rhythmLabel: string;
    rhythmPomodoro: string;
    rhythmStudy: string;
    rhythmOffice: string;
    rhythmSummary: string;
    individualNoteChip: string;
    schedulePreviewDays: string;
    schedulePreviewModes: string;
    scheduleChipAuto: string;
    scheduleChipManual: string;
    scheduleChipOvernight: string;
    scheduleChipDuration: string;
    scheduleChipAutoDesc: string;
    scheduleChipManualDesc: string;
    scheduleChipOvernightDesc: string;
    scheduleChipDurationDesc: string;
    durationPreviewTarget: string;
    durationPreviewAnytime: string;
    statsPreviewToday: string;
    statsPreviewStreak: string;
    statsPreviewChart: string;
    statsHintTapBar: string;
    statsOfflineBadge: string;
    permissionSlideTitle: string;
    permissionGrantedBadge: string;
    permissionNeededBadge: string;
    grantExactAlarmBtn: string;
    webPermNote: string;
    previewAlarmBtn: string;
    previewAlarmPlaying: string;
    previewVoiceSampleEn: string;
    previewVoiceSampleBn: string;
    soundToggle: string;
    voiceToggle: string;
    stepFocus: string;
    stepSchedule: string;
    stepAlarms: string;
    stepStats: string;
    stepSync: string;
    prevStep: string;
    nextStep: string;
    starterNote: string;
    guideOpenBtn: string;
    guideOpenDesc: string;
    guideCloseBtn: string;
    guideTitle: string;
  };
  privacy: {
    cardTitle: string;
    cardSubtitle: string;
    summaryPoints: string[];
    readFullBtn: string;
    screenTitle: string;
  };
  backup: {
    sectionTitle: string;
    sectionDesc: string;
    formatBadge: string;
    saveToDeviceBtn: string;
    shareBtn: string;
    importBtn: string;
    exportSuccess: string;
    saveSuccess: string;
    exportError: string;
    exportDialogTitle: string;
    importErrorInvalid: string;
    importErrorRead: string;
    previewTitle: string;
    previewSummary: string;
    mergeOption: string;
    replaceOption: string;
    importSuccess: string;
  };
}

export const translations: Record<AppLanguage, TranslationStrings> = {
  bn: {
    appName: 'Help Myself',
    tabs: {
      today: 'আজকে',
      schedule: 'শিডিউল',
      stats: 'পরিসংখ্যান',
      settings: 'সেটিংস',
    },
    phases: {
      inactive: 'শুরু হয়নি',
      outside_range: 'সময়ের বাইরে',
      focusing: 'ফোকাস চলছে',
      resting: 'রেস্ট চলছে',
      paused: 'পজ করা',
      awaiting_rest_ack: 'রেস্ট শুরু করুন',
      awaiting_focus_ack: 'আবার ফোকাস দিন',
      completed_range: 'আজকের রেঞ্জ শেষ',
    },
    today: {
      timeRange: 'সময়সীমা',
      durationHeader: 'মোট ফোকাস',
      durationReady: '{duration} সেশন প্রস্তুত · যেকোনো সময় শুরু করুন',
      durationAnytime: 'যেকোনো সময়',
      todayTotalFocus: 'আজ মোট ফোকাস',
      cyclesCompleted: 'সম্পন্ন সাইকেল',
      nextAlarmAt: 'অ্যালার্ম',
      startsAt: 'শুরু হবে',
      readyInRange: 'প্রস্তুত · নিচে ট্যাপ করে শুরু করুন',
      noActiveDay: 'আজ অ্যাক্টিভ দিন নয়',
      timelineTitle: 'আজকের টাইমলাইন',
      showAllSlots: 'সবগুলো দেখুন ({count}টি)',
      showFewerSlots: 'সংক্ষিপ্ত করুন',
      focusLabel: 'ফোকাস',
      restLabel: 'রেস্ট',
      actions: {
        pause: 'পজ করুন',
        resume: 'চালু করুন',
        startRest: 'রেস্ট শুরু করুন',
        startFocus: 'ফোকাস শুরু করুন',
        stopFocus: 'ফোকাস বন্ধ',
        createCustom: 'কাস্টম রুটিন',
        skipRest: 'রেস্ট স্কিপ',
        snooze5: '+৫ মি. স্নুজ',
        resetDay: 'রিসেট',
        testAlarm: 'অ্যালার্ম টেস্ট',
      },
      permissionPromptTitle: 'অ্যালার্ম পারমিশন চালু নেই',
      permissionPromptBody:
        'ফোন লক থাকলেও সময়মতো অ্যালার্ম ও ভয়েস পেতে নোটিফিকেশন পারমিশন দিন।',
      permissionPromptAllow: 'পারমিশন দিন',
      permissionPromptContinue: 'শব্দ ছাড়াই শুরু করুন',
      alarmModal: {
        focusDoneTitle: 'ফোকাস সময় পূর্ণ হয়েছে!',
        restDoneTitle: 'রেস্ট শেষ হয়েছে!',
        rangeDoneTitle: 'আজকের ফোকাস রেঞ্জ সম্পন্ন!',
        individualDoneTitle: 'স্বতন্ত্র টাইমার সম্পন্ন!',
        dismiss: 'ঠিক আছে',
      },
      individualTimer: {
        chipLabel: 'স্বতন্ত্র টাইমার',
        headerSubtitle: 'সেভ ছাড়াই · কোনো রেস্ট নেই',
        durationTitle: 'টাইমারের সময় (রেস্ট ছাড়া)',
        noRestHint: 'এটি এককালীন ফোকাস টাইমার — কোনো রেস্ট বা বিরতি থাকবে না।',
        readySubtitle: 'সময় সেট করে শুরু করুন',
        completedPhase: 'টাইমার শেষ',
        completedSubtitle: 'ফোকাস টাইমার সম্পন্ন হয়েছে',
        startButton: 'টাইমার শুরু করুন',
        stopButton: 'টাইমার বন্ধ',
        sessionName: 'স্বতন্ত্র টাইমার',
        sessionTitle: 'সেশন প্রিভিউ',
        invalidDuration: 'সঠিক ফোকাস মিনিট দিন (সর্বনিম্ন ১ মিনিট)।',
      },
    },
    schedule: {
      title: 'ফোকাস শিডিউল',
      profilesTitle: 'ফোকাস প্রোফাইল',
      addProfile: '+ নতুন প্রোফাইল',
      newProfileDefault: 'নতুন রুটিন',
      profileName: 'প্রোফাইলের নাম',
      deleteProfile: 'মুছুন',
      deleteConfirmTitle: 'প্রোফাইল মুছে ফেলবেন?',
      deleteConfirmBody: '"{name}" প্রোফাইলটি স্থায়ীভাবে মুছে যাবে।',
      dashboardActiveBadge: 'ড্যাশবোর্ডে চালু',
      unsavedNewBadge: 'নতুন (সেভ হয়নি)',
      unsavedChangesBadge: 'পরিবর্তন সেভ হয়নি',
      savedBadge: 'সেভ হয়েছে',
      unsavedDashboardHint: 'সেভ না করা পর্যন্ত ড্যাশবোর্ডে দেখাবে না।',
      discardDraft: 'বাতিল করুন',
      discardConfirmTitle: 'অসংরক্ষিত পরিবর্তন বাতিল করবেন?',
      discardConfirmBody:
        'আপনার সেভ না করা প্রোফাইল বা পরিবর্তনগুলো মুছে যাবে।',
      discardConfirmAction: 'বাতিল করুন',
      scheduleModeTitle: 'প্রোফাইলের ধরন',
      modeTimeRange: 'দৈনিক সময়সীমা',
      modeDuration: 'মোট সময় (Duration)',
      durationSessionTitle: 'মোট নিট ফোকাস সময়',
      durationHoursLabel: 'ঘণ্টা',
      durationMinutesLabel: 'মিনিট',
      durationNoScheduleHint:
        'নির্দিষ্ট ঘড়ির সময় বা সপ্তাহের দিনের বাধা নেই — যেকোনো সময় শুরু করতে পারবেন। প্রতি ফোকাস সাইকেল পর বিরতি আলাদাভাবে যোগ হবে।',
      summaryNetFocus: 'মোট নিট ফোকাস',
      summaryWithBreaks: 'বিরতিসহ মোট ও সাইকেল',
      durationValidationError:
        'সঠিক মোট ফোকাস সময় (১ মিনিট – ২৪ ঘণ্টা), ফোকাস ও বিরতির সময় দিন।',
      timeRangeTitle: 'দৈনিক সময়সীমা',
      startTime: 'শুরু',
      endTime: 'শেষ',
      overnightHint: 'রাত পেরিয়ে পরের দিন পর্যন্ত চলবে (Overnight)',
      focusIntervalTitle: 'ফোকাস অ্যালার্ম (Focus)',
      restDurationTitle: 'বিরতির সময় (Rest)',
      customMinutes: 'কাস্টম',
      minutesUnit: 'মিনিট',
      activeDaysTitle: 'সপ্তাহের অ্যাক্টিভ দিন',
      daysShort: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'],
      settingsTitle: 'অ্যাপ সেটিংস',
      languageLabel: 'ভাষা (Language)',
      autoContinueLabel: 'অটো-কন্টিনিউ মোড',
      autoContinueDesc:
        'অন থাকলে রেস্ট শেষে অটো পরের ফোকাস শুরু হবে; অফ থাকলে আপনি বাটন চাপলে শুরু হবে।',
      soundLabel: 'অ্যালার্ম সাউন্ড',
      voiceLabel: 'ভয়েস অ্যানাউন্সমেন্ট',
      voiceDesc:
        'অ্যাপ খোলা থাকলে বা Android-এ স্ক্রিন লকড থাকলেও চিমের পর ভয়েস দিয়ে মোট ফোকাস সময় বলে দেবে।',
      vibrationLabel: 'ভাইব্রেশন',
      saveButton: 'সেভ করুন',
      saveAndStartButton: 'সেভ ও শুরু করুন',
      savedToast: 'প্রোফাইল সেভ হয়েছে! চাইলে এখনই ফোকাস শুরু করতে পারেন।',
      permissionsTitle: 'পারমিশন ও ডিভাইস',
      notificationsOk: 'নোটিফিকেশন পারমিশন চালু আছে',
      notificationsMissing: 'অ্যালার্ম পেতে নোটিফিকেশন পারমিশন দিন',
      exactAlarmOk: 'Exact Alarm পারমিশন চালু আছে',
      exactAlarmMissing: 'সঠিক সময়ে অ্যালার্মের জন্য Exact Alarm পারমিশন দিন',
      requestPermission: 'পারমিশন দিন',
      exactAlarmRebuildBody:
        'এই অ্যাপ বিল্ডে Exact Alarm (SCHEDULE_EXACT_ALARM) পারমিশন যুক্ত নেই। নতুন করে Android বিল্ড তৈরি করুন, অথবা অ্যাপ সেটিংস থেকে পরীক্ষা করুন।',
      openSettings: 'সেটিংস খুলুন',
      batteryTipTitle: 'ব্যাকগ্রাউন্ড অ্যালার্ম টিপস',
      batteryTipBody:
        'Xiaomi, Samsung বা OnePlus ফোনে ঠিক সময়ে অ্যালার্ম পেতে App Info -> Battery-তে "Unrestricted" সিলেক্ট করুন।',
      openAppInfo: 'App Info খুলুন',
      inlinePermissionWarn:
        'সময়মতো অ্যালার্ম পেতে অনুগ্রহ করে বাকি পারমিশন দিন:',
      validationError:
        'শুরু ও শেষের সময় এবং ফোকাস মিনিট সঠিকভাবে দিন (ফোকাস >= ১ মিনিট)।',
      done: 'সম্পন্ন',
      appearanceTitle: 'অ্যাপিয়ারেন্স ও ভাষা',
      focusAlarmsTitle: 'ফোকাস ও অ্যালার্ম',
      summaryWindow: 'দৈনিক সময়সীমা',
      summaryCycles: 'আনুমানিক সাইকেল',
    },
    stats: {
      title: 'ফোকাস পরিসংখ্যান',
      todayFocus: 'আজকের ফোকাস',
      weekFocus: 'শেষ ৭ দিন',
      totalCycles: 'মোট সাইকেল',
      streak: 'টানা স্ট্রিক',
      daysUnit: 'দিন',
      last7Days: 'শেষ ৭ দিন',
      recentSessions: 'সাম্প্রতিক ফোকাস সেশন',
      emptyHistory:
        'এখনো কোনো ফোকাস সেশন সম্পন্ন হয়নি। প্রথম সাইকেল শেষ হলে এখানে দেখা যাবে!',
      clearHistory: 'হিস্ট্রি মুছুন',
      clearConfirmBody: 'আপনার সব ফোকাস সেশন হিস্ট্রি মুছে ফেলা হবে।',
      cyclesWord: 'সাইকেল',
    },
    notifications: {
      channelChimeFocus: 'ফোকাস শেষ (চাইম)',
      channelChimeRest: 'রেস্ট শেষ (চাইম)',
      channelVoiceFocus: 'ফোকাস শেষ (ভয়েস)',
      channelVoiceRest: 'রেস্ট শেষ (ভয়েস)',
      actionStartRest: 'রেস্ট শুরু',
      actionSkipRest: 'স্কিপ রেস্ট',
      actionSnooze: '+৫ মি. স্নুজ',
      actionStartFocus: 'ফোকাস শুরু',
    },
    common: {
      cancel: 'বাতিল',
      ok: 'ঠিক আছে',
      done: 'সম্পন্ন',
      retry: 'আবার চেষ্টা',
      recommended: 'প্রস্তাবিত',
      close: 'বন্ধ',
    },
    theme: {
      label: 'থিম',
      system: 'সিস্টেম',
      light: 'লাইট',
      dark: 'ডার্ক',
    },
    auth: {
      welcomeTitle: 'Help Myself-এ স্বাগতম',
      welcomeSubtitle:
        'ফোকাস রুটিন তৈরি করুন, ব্যাকগ্রাউন্ড অ্যালার্ম পান এবং আপনার অগ্রগতি নিরাপদে রাখুন।',
      featureSyncTitle: 'Google অ্যাকাউন্টে অটো সেভ',
      featureSyncDesc:
        'প্রোফাইল, সেটিংস ও ফোকাস হিস্ট্রি স্বয়ংক্রিয়ভাবে Google-এ ব্যাকআপ থাকবে।',
      featureBackupTitle: 'সহজ এক্সপোর্ট ও ইমপোর্ট',
      featureBackupDesc:
        'যেকোনো সময় একটি JSON ফাইল হিসেবে ডেটা সংরক্ষণ বা পুনরুদ্ধার করুন।',
      featureOfflineTitle: 'গেস্ট মোডে অফলাইন ব্যবহার',
      featureOfflineDesc:
        'লগইন ছাড়াই সব ফিচার ব্যবহার করুন; পরে সেটিংস থেকে Google যুক্ত করুন।',
      continueGoogle: 'Google দিয়ে চালিয়ে যান',
      continueGuest: 'গেস্ট হিসেবে চালিয়ে যান',
      guestNote:
        'অ্যাকাউন্ট ছাড়াই শুরু করুন — চাইলে পরে সেটিংস থেকে Google ব্যাকআপ চালু করতে পারবেন।',
      accountSectionTitle: 'অ্যাকাউন্ট ও সিঙ্ক',
      guestTitle: 'গেস্ট মোড',
      guestDesc:
        'ডেটা শুধুমাত্র এই ডিভাইসে সংরক্ষিত আছে। অটো ব্যাকআপের জন্য Google লগইন করুন।',
      guestBadge: 'গেস্ট',
      syncedBadge: 'সিঙ্কড',
      syncingBadge: 'সিঙ্ক হচ্ছে…',
      signInToSave: 'ডেটা সেভ করতে Google লগইন করুন',
      googleSignedInAs: 'Google-এ স্বয়ংক্রিয়ভাবে সংরক্ষিত হচ্ছে',
      syncNow: 'এখনই সিঙ্ক করুন',
      reconnectGoogle: 'আবার Google যুক্ত করুন',
      reconnectNeededStatus: 'Google সেশন মেয়াদোত্তীর্ণ · পুনরায় যুক্ত করুন',
      reconnectNeededBody:
        'আপনার Google সাইন-ইন সেশনের মেয়াদ শেষ বা বাতিল হয়েছে। সিঙ্ক চালু রাখতে আবার Google যুক্ত করুন।',
      signOut: 'সাইন আউট',
      signOutConfirmTitle: 'সাইন আউট করবেন?',
      signOutConfirmBody:
        'আপনার বর্তমান ডেটা এই ডিভাইসে গেস্ট মোডে থেকে যাবে, তবে নতুন পরিবর্তন আর Google-এ সিঙ্ক হবে না।',
      deleteCloudBtn: 'ক্লাউড ব্যাকআপ মুছুন ও ডিসকানেক্ট',
      deleteCloudConfirmTitle: 'ক্লাউড ব্যাকআপ মুছে ফেলবেন?',
      deleteCloudConfirmBody:
        'এটি আপনার Google Drive-এ সংরক্ষিত ক্লাউড ব্যাকআপ স্থায়ীভাবে মুছে ফেলবে এবং Google অ্যাকাউন্ট ডিসকানেক্ট করবে। এই ডিভাইসের লোকাল ডেটা গেস্ট মোডে থেকে যাবে।',
      deleteCloudConfirmAction: 'মুছুন ও ডিসকানেক্ট',
      deleteCloudSuccess:
        'Google Drive ব্যাকআপ মুছে ফেলা হয়েছে এবং অ্যাকাউন্ট ডিসকানেক্ট করা হয়েছে।',
      deleteCloudOffline: 'ক্লাউড ব্যাকআপ মুছতে ইন্টারনেট সংযোগ প্রয়োজন।',
      deleteCloudAuthRequired:
        'ক্লাউড ব্যাকআপ মুছতে অনুগ্রহ করে আগে Google অ্যাকাউন্ট আবার যুক্ত করুন।',
      deleteCloudFailed: 'ক্লাউড ব্যাকআপ মুছে ফেলা যায়নি।',
      syncStatusSynced: 'Google-এ সেভ হয়েছে',
      syncStatusSyncing: 'Google-এ সিঙ্ক হচ্ছে…',
      syncStatusPending: 'অপেক্ষমাণ পরিবর্তন রয়েছে',
      syncStatusOffline: 'অফলাইন · পরে সিঙ্ক হবে',
      syncStatusError: 'সিঙ্ক ব্যর্থ হয়েছে',
      lastSynced: 'শেষ সিঙ্ক',
      neverSynced: 'এখনো সিঙ্ক হয়নি',
      webUnsupported:
        'নেটিভ Google ক্লাউড সিঙ্ক Android/iOS ডেভেলপমেন্ট বিল্ডে কাজ করে। ওয়েবে JSON এক্সপোর্ট/ইমপোর্ট ব্যবহার করুন।',
      configMissingTitle: 'Google OAuth কনফিগারেশন প্রয়োজন',
      configMissingBody:
        'Google Sign-In চালু করতে app.json বা .env ফাইলে OAuth Client ID সেট করুন।',
      signInFailed: 'Google সাইন-ইন সম্পন্ন করা যায়নি।',
      conflictTitle: 'আগের Google ব্যাকআপ পাওয়া গেছে',
      conflictBody:
        'এই ডিভাইসের গেস্ট ডেটা এবং আপনার Google অ্যাকাউন্টের ডেটা কীভাবে সমন্বয় করতে চান?',
      mergeBoth: 'দুটো একসাথে মার্জ করুন (প্রস্তাবিত)',
      restoreFromGoogle: 'Google ব্যাকআপ রিস্টোর করুন',
      keepDeviceData: 'এই ডিভাইসের ডেটা রাখুন',
      slideBadge1: '১ · ফোকাস রিদম ও ড্যাশবোর্ড',
      slideTitle1: 'নিজের ছন্দে ফোকাস ও বিরতি সাজান',
      slideDesc1:
        'রুটিন প্রোফাইল বা রেস্ট ছাড়া কুইক "স্বতন্ত্র টাইমার" (১–৭২০ মি.) — দুভাবেই ফোকাস শুরু করতে পারেন।',
      slideBadge2: '২ · কাস্টম শিডিউল বিল্ডার',
      slideTitle2: 'সময়সীমা, মোট সময় ও অটো/ম্যানুয়াল',
      slideDesc2:
        'দৈনিক সময়সীমা, রাত পেরোনো শিডিউল বা দিনের বাধা ছাড়া "মোট সময়" প্রোফাইল—সাথে অটো বা ম্যানুয়াল কন্ট্রোল সেট করুন।',
      slideBadge3: '৩ · অ্যালার্ম, ভয়েস ও পারমিশন',
      slideTitle3: 'সময়মতো অ্যালার্ম ও বাংলা/ইংরেজি ভয়েস',
      slideDesc3:
        'ফোন লক থাকলেও ঠিক সময়ে চাইম ও ভয়েস অ্যালার্ম পেতে নিচের পারমিশনগুলো চালু করুন ও লাইভ টেস্ট করুন।',
      slideBadge4: '৪ · পরিসংখ্যান ও স্ট্রিক',
      slideTitle4: 'প্রতিদিনের অগ্রগতি ও ৭ দিনের গ্রাফ',
      slideDesc4:
        'আজকের মোট ফোকাস, সম্পন্ন সাইকেল, সাপ্তাহিক বার চার্ট এবং টানা ফোকাস স্ট্রিক অফলাইনেই ট্র্যাক করুন।',
      slideBadge5: '৫ · সিঙ্ক, ব্যাকআপ ও প্রাইভেসি',
      slideTitle5: 'সব ডেটা আপনার নিয়ন্ত্রণে ও নিরাপদ',
      slideDesc5:
        'বিজ্ঞাপন ও ট্র্যাকিংমুক্ত। অফলাইন গেস্ট মোড, পোর্টেবল JSON ব্যাকআপ কিংবা আপনার Google Drive-এ প্রাইভেট সিঙ্ক ব্যবহার করুন।',
      rhythmLabel: 'স্টার্টার রিদম বেছে নিন',
      rhythmPomodoro: '২৫/৫ পোমোডোরো',
      rhythmStudy: '৪৫/১০ ডিপ স্টাডি',
      rhythmOffice: '৬০/৫ অফিস ফোকাস',
      rhythmSummary:
        '{focus} মি. ফোকাস · {rest} মি. রেস্ট · দৈনিক ~{cycles} সাইকেল',
      individualNoteChip: 'রেস্ট ছাড়া কুইক টাইমারও ড্যাশবোর্ডে আছে',
      schedulePreviewDays: 'সক্রিয় দিন: রবি – বৃহঃ (অথবা সব দিন)',
      schedulePreviewModes: 'অটো-কন্টিনিউ ↔ ম্যানুয়াল অ্যাকনলেজমেন্ট',
      scheduleChipAuto: 'অটো',
      scheduleChipManual: 'ম্যানুয়াল',
      scheduleChipOvernight: 'ওভারনাইট',
      scheduleChipDuration: 'মোট সময়',
      scheduleChipAutoDesc:
        'একটি ধাপ শেষ হলেই স্বয়ংক্রিয়ভাবে পরের ফোকাস বা রেস্ট শুরু হবে।',
      scheduleChipManualDesc:
        'ধাপ শেষে অপেক্ষা করবে—আপনি কনফার্ম করলেই পরের সাইকেল শুরু হবে।',
      scheduleChipOvernightDesc:
        'রাত পেরোনো শিডিউল সাপোর্ট করে, যেমন রাত ৮:০০ থেকে ভোর ২:০০।',
      scheduleChipDurationDesc:
        'ঘড়ির সময় বা দিনের বাধা ছাড়াই মোট নিট ফোকাস (যেমন ৫ ঘণ্টা) লক্ষ্য সেট করুন।',
      durationPreviewTarget: '৫ ঘণ্টা নিট ফোকাস',
      durationPreviewAnytime: 'যেকোনো সময় শুরু · বিরতিসহ',
      statsPreviewToday: 'আজকের ফোকাস',
      statsPreviewStreak: 'টানা স্ট্রিক',
      statsPreviewChart: '৭ দিনের প্রগ্রেস চার্ট ও সেশন লগ',
      statsHintTapBar: 'যেকোনো দিনে ট্যাপ করে বিস্তারিত দেখুন',
      statsOfflineBadge: 'অফলাইনে নিরাপদ সেশন হিস্ট্রি',
      permissionSlideTitle: 'অ্যালার্মের জন্য প্রয়োজনীয় পারমিশন',
      permissionGrantedBadge: 'চালু আছে',
      permissionNeededBadge: 'অনুমতি দিন',
      grantExactAlarmBtn: 'Exact Alarm দিন',
      webPermNote:
        'ওয়েব ব্রাউজারে ট্যাব খোলা থাকলে সাউন্ড ও ভয়েস প্রিভিউ কাজ করে।',
      previewAlarmBtn: 'সাউন্ড ও ভয়েস টেস্ট করুন',
      previewAlarmPlaying: 'বাজছে…',
      previewVoiceSampleEn:
        '25 minutes total focus done. Take a 5 minute rest now.',
      previewVoiceSampleBn:
        'দারুণ! ২৫ মিনিট ফোকাস সম্পন্ন হয়েছে। এখন ৫ মিনিট রেস্ট নাও।',
      soundToggle: 'সাউন্ড',
      voiceToggle: 'ভয়েস',
      stepFocus: 'রিদম',
      stepSchedule: 'শিডিউল',
      stepAlarms: 'অ্যালার্ম',
      stepStats: 'হিসাব',
      stepSync: 'সিঙ্ক',
      prevStep: 'পেছনে',
      nextStep: 'পরবর্তী',
      starterNote: 'অ্যাপ ওপেন হলে আপনার নির্বাচিত প্রোফাইলটি অ্যাক্টিভ থাকবে।',
      guideOpenBtn: 'অ্যাপ গাইড ও ওয়েলকাম ট্যুর দেখুন',
      guideOpenDesc: 'পুরো অ্যাপের ফিচারগুলো স্লাইড আকারে আবার দেখুন।',
      guideCloseBtn: 'গাইড বন্ধ করুন',
      guideTitle: 'অ্যাপ গাইড',
    },
    privacy: {
      cardTitle: 'প্রাইভেসি পলিসি',
      cardSubtitle: 'আপনার ডেটা কীভাবে সুরক্ষিত থাকে',
      summaryPoints: [
        'সম্পূর্ণ লোকাল-ফার্স্ট: ডেভেলপারের কোনো সার্ভারে ডেটা সংগ্রহ করা হয় না।',
        'কোনো বিজ্ঞাপন, অ্যানালিটিক্স বা থার্ড-পার্টি ট্র্যাকিং SDK নেই।',
        'Google সিঙ্ক ঐচ্ছিক — শুধু আপনার Drive-এর গোপন appDataFolder ব্যবহার করে।',
        'যেকোনো সময় অ্যাপ থেকে ক্লাউড ও লোকাল ডেটা মুছে ফেলতে পারবেন।',
      ],
      readFullBtn: 'সম্পূর্ণ প্রাইভেসি পলিসি পড়ুন',
      screenTitle: 'প্রাইভেসি পলিসি',
    },
    backup: {
      sectionTitle: 'ব্যাকআপ ও রিস্টোর',
      sectionDesc:
        'আপনার প্রোফাইল, সেটিংস ও ফোকাস হিস্ট্রি পোর্টেবল JSON ফাইল হিসেবে ফোনের ফোল্ডারে সেভ, শেয়ার বা রিস্টোর করুন।',
      formatBadge: 'JSON (.json)',
      saveToDeviceBtn: 'ডিভাইসে সেভ',
      shareBtn: 'অন্য অ্যাপে শেয়ার (Drive / সোশ্যাল)',
      importBtn: 'ইমপোর্ট (.json)',
      exportSuccess: 'ব্যাকআপ ফাইল তৈরি হয়েছে!',
      saveSuccess: 'সেভ হয়েছে: {fileName}',
      exportError: 'ডেটা এক্সপোর্ট করা যায়নি।',
      exportDialogTitle: 'Help Myself ব্যাকআপ এক্সপোর্ট',
      importErrorInvalid: 'সঠিক Help Myself ব্যাকআপ JSON ফাইল নির্বাচন করুন।',
      importErrorRead: 'নির্বাচিত ফাইলটি পড়া যায়নি।',
      previewTitle: 'ব্যাকআপ প্রিভিউ',
      previewSummary: '{profiles}টি প্রোফাইল · {sessions}টি সেশন · {date}',
      mergeOption: 'আগের ডেটার সাথে মার্জ (প্রস্তাবিত)',
      replaceOption: 'সব ডেটা রিপ্লেস করুন',
      importSuccess: 'ডেটা সফলভাবে ইমপোর্ট হয়েছে!',
    },
  },
  en: {
    appName: 'Help Myself',
    tabs: {
      today: 'Today',
      schedule: 'Schedule',
      stats: 'Stats',
      settings: 'Settings',
    },
    phases: {
      inactive: 'Not Started',
      outside_range: 'Outside Range',
      focusing: 'Focusing',
      resting: 'Resting',
      paused: 'Paused',
      awaiting_rest_ack: 'Ready for Rest',
      awaiting_focus_ack: 'Back to Focus',
      completed_range: 'Range Completed',
    },
    today: {
      timeRange: 'Time Range',
      durationHeader: 'Focus Duration',
      durationReady: '{duration} session ready · Tap Start Focus anytime',
      durationAnytime: 'Anytime',
      todayTotalFocus: "Today's Total Focus",
      cyclesCompleted: 'Cycles Completed',
      nextAlarmAt: 'Next Alarm',
      startsAt: 'Starts at',
      readyInRange: 'Schedule ready · Tap Start Focus to begin',
      noActiveDay: 'Today is not selected in Active Days',
      timelineTitle: "Today's Timeline",
      showAllSlots: 'Show all ({count})',
      showFewerSlots: 'Show fewer',
      focusLabel: 'Focus',
      restLabel: 'Rest',
      actions: {
        pause: 'Pause',
        resume: 'Resume',
        startRest: 'Start Rest',
        startFocus: 'Start Focus',
        stopFocus: 'Stop Focus',
        createCustom: 'Custom Profile',
        skipRest: 'Skip Rest',
        snooze5: 'Snooze +5m',
        resetDay: 'Reset',
        testAlarm: 'Test Alarm',
      },
      permissionPromptTitle: 'Alarm Permission Needed',
      permissionPromptBody:
        'Allow notifications so you receive focus and break alarms even when your screen is locked.',
      permissionPromptAllow: 'Allow Permission',
      permissionPromptContinue: 'Start Silently',
      alarmModal: {
        focusDoneTitle: 'Focus Milestone Reached!',
        restDoneTitle: 'Rest Time Over!',
        rangeDoneTitle: 'Daily Range Completed!',
        individualDoneTitle: 'Timer Completed!',
        dismiss: 'Got it',
      },
      individualTimer: {
        chipLabel: 'Individual Timer',
        headerSubtitle: 'No profile saved · No rest option',
        durationTitle: 'Timer Duration (No Rest)',
        noRestHint: 'One-off countdown timer — no rest or break phase.',
        readySubtitle: 'Set duration and start · No rest',
        completedPhase: 'Timer Done',
        completedSubtitle: 'Individual timer completed',
        startButton: 'Start Timer',
        stopButton: 'Stop Timer',
        sessionName: 'Individual Timer',
        sessionTitle: 'Session Preview',
        invalidDuration: 'Please enter a valid duration (>= 1 min).',
      },
    },
    schedule: {
      title: 'Focus Schedule',
      profilesTitle: 'Focus Profiles',
      addProfile: '+ New Profile',
      newProfileDefault: 'New Routine',
      profileName: 'Profile Name',
      deleteProfile: 'Delete',
      deleteConfirmTitle: 'Delete profile?',
      deleteConfirmBody: '"{name}" will be permanently removed from your routines.',
      dashboardActiveBadge: 'Active on Dashboard',
      unsavedNewBadge: 'New (Unsaved)',
      unsavedChangesBadge: 'Unsaved Changes',
      savedBadge: 'Saved',
      unsavedDashboardHint:
        'Unsaved profiles are hidden from the Dashboard until saved.',
      discardDraft: 'Discard',
      discardConfirmTitle: 'Discard unsaved changes?',
      discardConfirmBody: 'Your unsaved profile or edits will be discarded.',
      discardConfirmAction: 'Discard',
      scheduleModeTitle: 'Profile Mode',
      modeTimeRange: 'Daily Schedule',
      modeDuration: 'Focus Duration',
      durationSessionTitle: 'Total Net Focus Duration',
      durationHoursLabel: 'Hours',
      durationMinutesLabel: 'Minutes',
      durationNoScheduleHint:
        'No clock window or weekday restriction — start anytime. Breaks are added between focus cycles so you reach your full net focus.',
      summaryNetFocus: 'Net Focus',
      summaryWithBreaks: 'Total & Cycles',
      durationValidationError:
        'Please enter a valid total focus duration (1 min – 24h), focus interval, and rest duration.',
      timeRangeTitle: 'Daily Time Range (Local Time)',
      startTime: 'Start',
      endTime: 'End',
      overnightHint: 'Runs overnight into the next day',
      focusIntervalTitle: 'Focus Alarm Interval',
      restDurationTitle: 'Rest / Break Duration',
      customMinutes: 'Custom (min)',
      minutesUnit: 'min',
      activeDaysTitle: 'Active Days',
      daysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      settingsTitle: 'App Settings',
      languageLabel: 'Language',
      autoContinueLabel: 'Auto-Continue Mode',
      autoContinueDesc:
        'When ON, the next focus/rest phase starts automatically. When OFF, you confirm manually.',
      soundLabel: 'Alarm Sound',
      voiceLabel: 'Voice Announcements',
      voiceDesc:
        'Speaks live focus totals in foreground and via background TTS alerts on Android locked screens.',
      vibrationLabel: 'Vibration',
      saveButton: 'Save Profile',
      saveAndStartButton: 'Save & Start Focus',
      savedToast: 'Profile saved! Start focus whenever you are ready.',
      permissionsTitle: 'Permissions & Device',
      notificationsOk: 'Notification permission granted',
      notificationsMissing: 'Grant notification permission to receive alarms',
      exactAlarmOk: 'Exact Alarm permission granted',
      exactAlarmMissing: 'Grant Exact Alarm permission for on-time alarms',
      requestPermission: 'Grant Permission',
      exactAlarmRebuildBody:
        'This app build does not declare the Exact Alarm (SCHEDULE_EXACT_ALARM) permission yet. Rebuild the Android app, or check App Settings.',
      openSettings: 'Open Settings',
      batteryTipTitle: 'Background Alarm Tip',
      batteryTipBody:
        'On Xiaomi, Samsung, or OnePlus phones, set Battery to "Unrestricted" in App Info so alarms are never delayed.',
      openAppInfo: 'Open App Info',
      inlinePermissionWarn: 'Grant missing permissions for on-time alarms:',
      validationError:
        'Please enter valid start/end times and focus duration (>= 1 min).',
      done: 'Done',
      appearanceTitle: 'Appearance & Language',
      focusAlarmsTitle: 'Focus & Alarms',
      summaryWindow: 'Daily Window',
      summaryCycles: 'Est. Cycles',
    },
    stats: {
      title: 'Focus Statistics',
      todayFocus: 'Today',
      weekFocus: 'Last 7 Days',
      totalCycles: 'Total Cycles',
      streak: 'Current Streak',
      daysUnit: 'days',
      last7Days: 'Last 7 Days Progress',
      recentSessions: 'Recent Focus Sessions',
      emptyHistory:
        'No focus sessions recorded yet. Finish your first cycle to see stats here!',
      clearHistory: 'Clear History',
      clearConfirmBody:
        'This will permanently delete all recorded focus session logs on this device.',
      cyclesWord: 'cycles',
    },
    notifications: {
      channelChimeFocus: 'Focus Complete (Chime)',
      channelChimeRest: 'Rest Complete (Chime)',
      channelVoiceFocus: 'Focus Complete (Voice)',
      channelVoiceRest: 'Rest Complete (Voice)',
      actionStartRest: 'Start Rest',
      actionSkipRest: 'Skip Rest',
      actionSnooze: 'Snooze +5m',
      actionStartFocus: 'Start Focus',
    },
    common: {
      cancel: 'Cancel',
      ok: 'OK',
      done: 'Done',
      retry: 'Retry',
      recommended: 'Recommended',
      close: 'Close',
    },
    theme: {
      label: 'Theme',
      system: 'System',
      light: 'Light',
      dark: 'Dark',
    },
    auth: {
      welcomeTitle: 'Welcome to Help Myself',
      welcomeSubtitle:
        'Build structured focus routines, get reliable alarms, and keep your progress safe everywhere.',
      featureSyncTitle: 'Auto-Save to Google Account',
      featureSyncDesc:
        'Profiles, preferences, and focus logs stay backed up automatically.',
      featureBackupTitle: 'Portable Export & Import',
      featureBackupDesc:
        'Back up or move your data anytime using a single JSON file.',
      featureOfflineTitle: 'Private Guest Mode',
      featureOfflineDesc:
        'Start offline right away and link Google later from Settings.',
      continueGoogle: 'Continue with Google',
      continueGuest: 'Continue as Guest',
      guestNote:
        'No account required — you can link Google anytime in Settings for cloud backup.',
      accountSectionTitle: 'Account & Cloud Sync',
      guestTitle: 'Guest Mode',
      guestDesc:
        'Data is saved on this device only. Sign in with Google to auto-save to the cloud.',
      guestBadge: 'Guest',
      syncedBadge: 'Synced',
      syncingBadge: 'Syncing…',
      signInToSave: 'Sign in with Google to Save Data',
      googleSignedInAs: 'Auto-saving to Google Account',
      syncNow: 'Sync Now',
      reconnectGoogle: 'Reconnect Google',
      reconnectNeededStatus: 'Google session expired · reconnect required',
      reconnectNeededBody:
        'Your Google session has expired or was revoked. Reconnect your Google account to resume syncing.',
      signOut: 'Sign Out',
      signOutConfirmTitle: 'Sign out of Google?',
      signOutConfirmBody:
        'Your current data stays on this device in Guest mode, and new changes will no longer sync to Google.',
      deleteCloudBtn: 'Delete Cloud Backup & Disconnect',
      deleteCloudConfirmTitle: 'Delete Cloud Backup?',
      deleteCloudConfirmBody:
        'This will permanently delete your cloud backup from Google Drive and disconnect your Google account. Your local data on this device will remain in Guest mode.',
      deleteCloudConfirmAction: 'Delete & Disconnect',
      deleteCloudSuccess:
        'Your Google Drive backup has been deleted and your Google account is disconnected.',
      deleteCloudOffline:
        'An internet connection is required to delete your cloud backup.',
      deleteCloudAuthRequired:
        'Please reconnect your Google account first so we can delete the cloud backup.',
      deleteCloudFailed: 'Could not delete the cloud backup.',
      syncStatusSynced: 'Saved to Google',
      syncStatusSyncing: 'Syncing to Google…',
      syncStatusPending: 'Pending local changes',
      syncStatusOffline: 'Offline · will sync automatically',
      syncStatusError: 'Sync failed',
      lastSynced: 'Last synced',
      neverSynced: 'Not synced yet',
      webUnsupported:
        'Native Google Cloud Sync runs on Android/iOS builds. On Web, use JSON Export/Import below.',
      configMissingTitle: 'Google OAuth Setup Required',
      configMissingBody:
        'Configure your Google OAuth Client IDs in app.json or .env and rebuild to enable Google Sign-In.',
      signInFailed: 'Could not complete Google Sign-In.',
      conflictTitle: 'Existing Google Backup Found',
      conflictBody:
        'You have local Guest data and an existing backup in your Google account. How would you like to proceed?',
      mergeBoth: 'Merge Both (Recommended)',
      restoreFromGoogle: 'Restore from Google',
      keepDeviceData: 'Keep Device Data',
      slideBadge1: '1 · Focus Rhythm & Dashboard',
      slideTitle1: 'Build your own focus & rest flow',
      slideDesc1:
        'Run recurring daily schedules or switch to the rest-free Individual Timer (1–720m) anytime.',
      slideBadge2: '2 · Custom Schedule Builder',
      slideTitle2: 'Daily windows, Duration & Auto/Manual',
      slideDesc2:
        'Build daytime or overnight windows, or schedule-free Focus Duration targets with Auto-Continue or Manual control.',
      slideBadge3: '3 · Alarms, Voice & Permissions',
      slideTitle3: 'On-time chimes & bilingual voice cues',
      slideDesc3:
        'Allow alarm permissions below so chimes and English/Bengali voice alerts fire reliably even when locked.',
      slideBadge4: '4 · Stats & Streaks',
      slideTitle4: 'Track daily totals & 7-day streaks',
      slideDesc4:
        'View today’s focus minutes, completed cycles, interactive 7-day bar charts, and daily streaks.',
      slideBadge5: '5 · Sync, Backup & Privacy',
      slideTitle5: 'Keep your data safe & private',
      slideDesc5:
        'Zero ads or trackers. Use offline Guest mode, portable JSON backups, or private Google Drive sync.',
      rhythmLabel: 'Choose a starter rhythm',
      rhythmPomodoro: '25/5 Pomodoro',
      rhythmStudy: '45/10 Deep Study',
      rhythmOffice: '60/5 Office Focus',
      rhythmSummary: '{focus}m focus · {rest}m rest · ~{cycles} cycles / day',
      individualNoteChip: 'Also includes a rest-free Individual Timer',
      schedulePreviewDays: 'Active Days: Sun – Thu (or custom weekdays)',
      schedulePreviewModes: 'Auto-Continue ↔ Manual Acknowledgement',
      scheduleChipAuto: 'Auto',
      scheduleChipManual: 'Manual',
      scheduleChipOvernight: 'Overnight',
      scheduleChipDuration: 'Duration',
      scheduleChipAutoDesc:
        'Automatically starts the next focus or rest phase as soon as an alarm ends.',
      scheduleChipManualDesc:
        'Pauses at phase end until you tap to confirm and begin the next cycle.',
      scheduleChipOvernightDesc:
        'Supports late-night windows crossing midnight, like 8:00 PM to 2:00 AM.',
      scheduleChipDurationDesc:
        'Set a net focus goal (e.g. 5h) without clock or weekday limits — start anytime.',
      durationPreviewTarget: '5h Net Focus',
      durationPreviewAnytime: 'Start anytime · breaks added',
      statsPreviewToday: "Today's Focus",
      statsPreviewStreak: 'Current Streak',
      statsPreviewChart: '7-Day Progress Chart & Session Logs',
      statsHintTapBar: 'Tap any bar above to inspect daily focus',
      statsOfflineBadge: '100% Offline Session History',
      permissionSlideTitle: 'Permissions for Reliable Alarms',
      permissionGrantedBadge: 'Granted',
      permissionNeededBadge: 'Required',
      grantExactAlarmBtn: 'Allow Exact Alarm',
      webPermNote:
        'On web, sound and voice previews play while this browser tab is active.',
      previewAlarmBtn: 'Test Chime & Voice',
      previewAlarmPlaying: 'Playing…',
      previewVoiceSampleEn:
        '25 minutes total focus done. Take a 5 minute rest now.',
      previewVoiceSampleBn:
        'দারুণ! ২৫ মিনিট ফোকাস সম্পন্ন হয়েছে। এখন ৫ মিনিট রেস্ট নাও।',
      soundToggle: 'Sound',
      voiceToggle: 'Voice',
      stepFocus: 'Rhythm',
      stepSchedule: 'Schedule',
      stepAlarms: 'Alarms',
      stepStats: 'Stats',
      stepSync: 'Sync',
      prevStep: 'Back',
      nextStep: 'Next',
      starterNote:
        'Your selected profile will be active as soon as the app opens.',
      guideOpenBtn: 'App Guide & Welcome Tour',
      guideOpenDesc: 'Review all app features anytime in interactive slides.',
      guideCloseBtn: 'Close Guide',
      guideTitle: 'App Guide',
    },
    privacy: {
      cardTitle: 'Privacy Policy',
      cardSubtitle: 'How your data is handled and protected',
      summaryPoints: [
        'Local-first design: no developer-operated backend servers.',
        'Zero advertisements, analytics, or third-party tracking SDKs.',
        'Optional Google Sign-In uses only hidden Google Drive appDataFolder.',
        'Delete your cloud backup or local session history anytime.',
      ],
      readFullBtn: 'Read Full Privacy Policy',
      screenTitle: 'Privacy Policy',
    },
    backup: {
      sectionTitle: 'Data Backup & Restore',
      sectionDesc:
        'Save your focus profiles, settings, and session history to a local folder, share via apps, or restore from JSON.',
      formatBadge: 'JSON (.json)',
      saveToDeviceBtn: 'Save to Device',
      shareBtn: 'Share via Apps (Drive, Messaging…)',
      importBtn: 'Import (.json)',
      exportSuccess: 'Backup file exported!',
      saveSuccess: 'Saved: {fileName}',
      exportError: 'Could not export backup data.',
      exportDialogTitle: 'Export Help Myself Backup',
      importErrorInvalid: 'Please select a valid Help Myself JSON backup file.',
      importErrorRead: 'Could not read the selected file.',
      previewTitle: 'Restore Backup Preview',
      previewSummary:
        '{profiles} profiles · {sessions} focus sessions · {date}',
      mergeOption: 'Merge with Current Data (Recommended)',
      replaceOption: 'Replace All Local Data',
      importSuccess: 'Backup imported successfully!',
    },
  },
};

export function formatDurationText(
  totalMinutes: number,
  lang: AppLanguage,
): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;

  if (lang === 'bn') {
    if (hours > 0 && mins > 0) return `${hours} ঘণ্টা ${mins} মিনিট`;
    if (hours > 0) return `${hours} ঘণ্টা`;
    return `${mins} মিনিট`;
  }

  const hourLabel = hours === 1 ? 'hour' : 'hours';
  const minLabel = mins === 1 ? 'minute' : 'minutes';

  if (hours > 0 && mins > 0) return `${hours} ${hourLabel} ${mins} ${minLabel}`;
  if (hours > 0) return `${hours} ${hourLabel}`;
  return `${mins} ${minLabel}`;
}

/** Expands shorthand English duration units (e.g. 25m, 5 min, 1h) so TTS never reads "m" as meters. */
export function normalizeEnglishSpeechText(text: string): string {
  return text
    .replace(
      /\b(\d+(?:\.\d+)?)\s*(?:hrs?|h)(?![a-zA-Z])(\d)?/gi,
      (_, raw: string, nextDigit?: string) => {
        const value = Number(raw);
        const label = value === 1 ? 'hour' : 'hours';
        return nextDigit ? `${raw} ${label} ${nextDigit}` : `${raw} ${label}`;
      },
    )
    .replace(
      /\b(\d+(?:\.\d+)?)\s*(?:mins?|m)(?![a-zA-Z])/gi,
      (_, raw: string) => {
        const value = Number(raw);
        return `${raw} ${value === 1 ? 'minute' : 'minutes'}`;
      },
    );
}

export function formatCompactDurationText(
  totalMinutes: number,
  lang: AppLanguage,
): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;

  if (lang === 'bn') {
    if (hours > 0 && mins > 0) return `${hours} ঘ. ${mins} মি.`;
    if (hours > 0) return `${hours} ঘণ্টা`;
    return `${mins} মি.`;
  }

  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

export function buildFocusDoneMessage(
  cumulativeMinutes: number,
  restMinutes: number,
  lang: AppLanguage,
): { title: string; body: string } {
  const totalStr = formatDurationText(cumulativeMinutes, lang);
  const restStr = formatDurationText(restMinutes, lang);

  if (lang === 'bn') {
    if (restMinutes > 0) {
      return {
        title: `মোট ${totalStr} ফোকাস সম্পূর্ণ!`,
        body: `তুমি মোট ${totalStr} ফোকাস দিয়ে কাজ করেছো। এখন ${restStr} রেস্ট নাও, তারপর আবার ফোকাস দাও।`,
      };
    }
    return {
      title: `মোট ${totalStr} ফোকাস সম্পূর্ণ!`,
      body: `তুমি মোট ${totalStr} ফোকাস দিয়ে কাজ করেছো। এভাবেই চালিয়ে যাও!`,
    };
  }

  if (restMinutes > 0) {
    return {
      title: `${totalStr} Total Focus Done!`,
      body: `You focused for ${totalStr} in total. Take a rest for ${restStr} now, then focus again.`,
    };
  }
  return {
    title: `${totalStr} Total Focus Done!`,
    body: `You focused for ${totalStr} in total. Keep up the great work!`,
  };
}

export function buildRestDoneMessage(lang: AppLanguage): {
  title: string;
  body: string;
} {
  if (lang === 'bn') {
    return {
      title: 'রেস্ট শেষ! আবার ফোকাস দাও',
      body: 'বিরতির সময় শেষ হয়েছে। চলো আবার ফোকাস শুরু করি!',
    };
  }
  return {
    title: 'Rest Complete! Back to Focus',
    body: 'Your break is over. Let’s start the next focus session!',
  };
}

export function buildRangeDoneMessage(
  totalFocusMinutes: number,
  lang: AppLanguage,
): { title: string; body: string } {
  const totalStr = formatDurationText(totalFocusMinutes, lang);
  if (lang === 'bn') {
    return {
      title: 'আজকের টাইম রেঞ্জ শেষ!',
      body: `দারুণ! আজকের পুরো সময়ে তুমি মোট ${totalStr} ফোকাস দিয়ে কাজ করেছো।`,
    };
  }
  return {
    title: 'Daily Time Range Completed!',
    body: `Great job! You focused for ${totalStr} in total during today’s schedule.`,
  };
}

export function buildIndividualDoneMessage(
  focusMinutes: number,
  lang: AppLanguage,
): { title: string; body: string } {
  const durStr = formatDurationText(focusMinutes, lang);
  if (lang === 'bn') {
    return {
      title: `${durStr} ফোকাস টাইমার শেষ!`,
      body: `দারুণ! তুমি ${durStr} ফোকাস সেশন সম্পন্ন করেছো।`,
    };
  }
  return {
    title: `${durStr} Timer Complete!`,
    body: `Great job! You completed an individual focus session of ${durStr}.`,
  };
}
