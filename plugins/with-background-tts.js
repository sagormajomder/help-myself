const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins');

const SERVICE_CLASS_SHORT = '.notifications.FocusNotificationsService';

function ensurePermission(manifest, permissionName) {
  manifest['uses-permission'] = manifest['uses-permission'] || [];
  const exists = manifest['uses-permission'].some(
    (entry) => entry.$?.['android:name'] === permissionName
  );
  if (!exists) {
    manifest['uses-permission'].push({
      $: { 'android:name': permissionName },
    });
  }
}

function ensureTtsQuery(manifest) {
  manifest.queries = manifest.queries || [{}];
  if (manifest.queries.length === 0) {
    manifest.queries.push({});
  }
  const queriesNode = manifest.queries[0];
  queriesNode.intent = queriesNode.intent || [];
  const hasTtsIntent = queriesNode.intent.some((intent) =>
    intent.action?.some((a) => a.$?.['android:name'] === 'android.intent.action.TTS_SERVICE')
  );
  if (!hasTtsIntent) {
    queriesNode.intent.push({
      action: [{ $: { 'android:name': 'android.intent.action.TTS_SERVICE' } }],
    });
  }
}

function ensureReceiver(application) {
  application.receiver = application.receiver || [];
  const existingIdx = application.receiver.findIndex(
    (r) => r.$?.['android:name'] === SERVICE_CLASS_SHORT
  );

  const receiverEntry = {
    $: {
      'android:name': SERVICE_CLASS_SHORT,
      'android:enabled': 'true',
      'android:exported': 'false',
    },
    'intent-filter': [
      {
        $: { 'android:priority': '10' },
        action: [
          { $: { 'android:name': 'expo.modules.notifications.NOTIFICATION_EVENT' } },
          { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
          { $: { 'android:name': 'android.intent.action.REBOOT' } },
          { $: { 'android:name': 'android.intent.action.QUICKBOOT_POWERON' } },
          { $: { 'android:name': 'com.htc.intent.action.QUICKBOOT_POWERON' } },
          { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
        ],
      },
    ],
  };

  if (existingIdx >= 0) {
    application.receiver[existingIdx] = receiverEntry;
  } else {
    application.receiver.push(receiverEntry);
  }
}

function buildFocusTtsSpeakerKt(pkg) {
  return `package ${pkg}.notifications

import android.content.Context
import android.media.AudioAttributes
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import java.util.Locale
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

object FocusTtsSpeaker {
  private const val TAG = "FocusTtsSpeaker"
  private const val WAKE_LOCK_TIMEOUT_MS = 18_000L

  fun speak(
    context: Context,
    text: String,
    lang: String,
    fallbackEnglishText: String,
    delayMs: Long
  ) {
    val trimmed = text.trim()
    if (trimmed.isEmpty()) return

    val appContext = context.applicationContext
    val powerManager = appContext.getSystemService(Context.POWER_SERVICE) as? PowerManager
    val wakeLock = powerManager?.newWakeLock(
      PowerManager.PARTIAL_WAKE_LOCK,
      "\${appContext.packageName}:FocusTtsWakeLock"
    )
    try {
      wakeLock?.setReferenceCounted(false)
      wakeLock?.acquire(WAKE_LOCK_TIMEOUT_MS)
    } catch (e: Exception) {
      Log.w(TAG, "Failed to acquire wakeLock: \${e.message}")
    }

    val mainHandler = Handler(Looper.getMainLooper())
    val safeDelay = delayMs.coerceIn(0L, 4_000L)

    mainHandler.postDelayed({
      startTtsOnMain(appContext, trimmed, lang, fallbackEnglishText.trim(), wakeLock, mainHandler)
    }, safeDelay)
  }

  private fun startTtsOnMain(
    appContext: Context,
    text: String,
    lang: String,
    fallbackEnglishText: String,
    wakeLock: PowerManager.WakeLock?,
    mainHandler: Handler
  ) {
    val cleanedUp = AtomicBoolean(false)
    var ttsInstance: TextToSpeech? = null

    val cleanup = {
      if (cleanedUp.compareAndSet(false, true)) {
        mainHandler.post {
          try {
            ttsInstance?.stop()
            ttsInstance?.shutdown()
          } catch (_: Exception) {
          }
          ttsInstance = null
        }
        try {
          if (wakeLock?.isHeld == true) {
            wakeLock.release()
          }
        } catch (_: Exception) {
        }
      }
    }

    mainHandler.postDelayed(cleanup, WAKE_LOCK_TIMEOUT_MS - 1_000L)

    try {
      ttsInstance = TextToSpeech(appContext) { status ->
        if (status != TextToSpeech.SUCCESS) {
          Log.w(TAG, "TextToSpeech init failed with status=$status")
          cleanup()
          return@TextToSpeech
        }

        val tts = ttsInstance ?: run {
          cleanup()
          return@TextToSpeech
        }

        try {
          val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
          tts.setAudioAttributes(attrs)
          tts.setPitch(1.0f)
          tts.setSpeechRate(0.95f)

          var chosenLocale = Locale.US
          var chosenText = text

          if (lang.lowercase(Locale.ROOT).startsWith("bn")) {
            val bnBd = Locale("bn", "BD")
            val bnGeneric = Locale("bn")
            val availBd = tts.isLanguageAvailable(bnBd)
            val availGen = tts.isLanguageAvailable(bnGeneric)
            when {
              availBd >= TextToSpeech.LANG_AVAILABLE -> {
                chosenLocale = bnBd
              }
              availGen >= TextToSpeech.LANG_AVAILABLE -> {
                chosenLocale = bnGeneric
              }
              fallbackEnglishText.isNotEmpty() -> {
                chosenLocale = Locale.US
                chosenText = fallbackEnglishText
              }
              else -> {
                chosenLocale = Locale.US
              }
            }
          }

          tts.language = chosenLocale

          val utteranceId = "focus_tts_\${UUID.randomUUID()}"
          tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) {}
            override fun onDone(id: String?) {
              cleanup()
            }
            @Deprecated("Deprecated in Java")
            override fun onError(id: String?) {
              cleanup()
            }
            override fun onError(id: String?, errorCode: Int) {
              cleanup()
            }
          })

          val params = Bundle().apply {
            putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, utteranceId)
          }
          val speakResult = tts.speak(chosenText, TextToSpeech.QUEUE_FLUSH, params, utteranceId)
          if (speakResult == TextToSpeech.ERROR) {
            Log.w(TAG, "tts.speak returned ERROR")
            cleanup()
          }
        } catch (e: Exception) {
          Log.w(TAG, "Error during TTS speak: \${e.message}")
          cleanup()
        }
      }
    } catch (e: Exception) {
      Log.w(TAG, "Failed to construct TextToSpeech: \${e.message}")
      cleanup()
    }
  }
}
`;
}

function buildFocusPresentationDelegateKt(pkg) {
  return `package ${pkg}.notifications

import android.content.Context
import expo.modules.notifications.notifications.model.Notification
import expo.modules.notifications.notifications.model.NotificationBehaviorRecord
import expo.modules.notifications.service.delegates.ExpoPresentationDelegate

class FocusPresentationDelegate(context: Context) : ExpoPresentationDelegate(context) {
  override fun presentNotification(
    notification: Notification,
    behavior: NotificationBehaviorRecord?
  ) {
    super.presentNotification(notification, behavior)

    // behavior == null means the notification is being presented from background,
    // locked screen, or killed state (not foreground JS handler).
    if (behavior != null) {
      return
    }

    val data = notification.notificationRequest.content.body ?: return
    val voiceEnabled = data.optBoolean("voiceEnabled", false)
    if (!voiceEnabled) {
      return
    }

    val speakText = data.optString("speakText", "")
    if (speakText.isBlank()) {
      return
    }

    val speakLang = data.optString("speakLang", "en")
    val speakFallbackEn = data.optString("speakFallbackEn", "")
    val ttsDelayMs = data.optLong("ttsDelayMs", 0L)

    FocusTtsSpeaker.speak(
      context = context,
      text = speakText,
      lang = speakLang,
      fallbackEnglishText = speakFallbackEn,
      delayMs = ttsDelayMs
    )
  }
}
`;
}

function buildFocusNotificationsServiceKt(pkg) {
  return `package ${pkg}.notifications

import android.content.Context
import expo.modules.notifications.service.NotificationsService
import expo.modules.notifications.service.interfaces.PresentationDelegate

class FocusNotificationsService : NotificationsService() {
  override fun getPresentationDelegate(context: Context): PresentationDelegate =
    FocusPresentationDelegate(context)
}
`;
}

module.exports = function withBackgroundTts(config) {
  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    ensurePermission(manifest, 'android.permission.WAKE_LOCK');
    ensureTtsQuery(manifest);

    const application = manifest.application?.[0];
    if (application) {
      ensureReceiver(application);
    }
    return modConfig;
  });

  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const pkg = modConfig.android?.package || 'com.sagormajomder.helpmyself';
      const pkgPath = pkg.replace(/\./g, '/');
      const targetDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        pkgPath,
        'notifications'
      );

      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(
        path.join(targetDir, 'FocusTtsSpeaker.kt'),
        buildFocusTtsSpeakerKt(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'FocusPresentationDelegate.kt'),
        buildFocusPresentationDelegateKt(pkg),
        'utf8'
      );
      fs.writeFileSync(
        path.join(targetDir, 'FocusNotificationsService.kt'),
        buildFocusNotificationsServiceKt(pkg),
        'utf8'
      );

      return modConfig;
    },
  ]);

  return config;
};
