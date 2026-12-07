import type { AppLanguage } from '@/types/focus';

export interface PrivacyDataRow {
  category: string;
  whenCollected: string;
  whereStored: string;
  purpose: string;
}

export interface PrivacyLinkItem {
  label: string;
  url: string;
}

export interface PrivacySection {
  id: string;
  title: string;
  paragraphs?: string[];
  highlight?: string;
  bullets?: string[];
  orderedSteps?: string[];
  subheadings?: {
    title: string;
    paragraphs?: string[];
    bullets?: string[];
    orderedSteps?: string[];
  }[];
  dataTable?: PrivacyDataRow[];
  links?: PrivacyLinkItem[];
}

export interface PrivacyPolicyDocument {
  title: string;
  eyebrow: string;
  effectiveDateLabel: string;
  effectiveDateValue: string;
  packageLabel: string;
  packageValue: string;
  developerLabel: string;
  developerValue: string;
  contactLabel: string;
  contactEmail: string;
  sections: PrivacySection[];
}

export const PRIVACY_POLICY_CONTENT: Record<AppLanguage, PrivacyPolicyDocument> = {
  en: {
    title: 'Privacy Policy for Help Myself',
    eyebrow: 'Legal & Data Safety',
    effectiveDateLabel: 'Effective Date',
    effectiveDateValue: 'December 7, 2026',
    packageLabel: 'App Package',
    packageValue: 'com.sagormajomder.helpmyself',
    developerLabel: 'Developer',
    developerValue: 'Sagor Majomder',
    contactLabel: 'Contact',
    contactEmail: 'sagormajomder@gmail.com',
    sections: [
      {
        id: 'overview',
        title: '1. Overview',
        paragraphs: [
          'This Privacy Policy explains how Help Myself ("the App", package ID com.sagormajomder.helpmyself), developed by Sagor Majomder, handles your information. Help Myself is a local-first focus timer, routine scheduler, and alarm application designed to protect your privacy.',
        ],
        highlight:
          'Key Privacy Facts: Help Myself operates without developer-hosted backend servers, displays no advertisements, and includes no third-party analytics, crash-tracking, or ad SDKs. Signing in with Google is completely optional.',
      },
      {
        id: 'data-we-access',
        title: '2. Data We Access & Store',
        paragraphs: [
          'Depending on whether you use Guest Mode or optional Google Cloud Sync, Help Myself handles the following categories of information:',
        ],
        dataTable: [
          {
            category: 'Focus routines (Daily Schedule & Duration profiles), app settings, and session history logs',
            whenCollected: 'Always (while you use the app)',
            whereStored:
              'On your device (SQLite & local key-value storage), and optionally your Google Drive appDataFolder',
            purpose:
              'Run timers, schedule alarms, render your 7-day stats & streaks, and sync/backup across your devices',
          },
          {
            category:
              'Google Account basic profile (User ID, name, email address, profile photo URL)',
            whenCollected: 'Only if you tap Continue with Google or Sign in with Google',
            whereStored: 'Locally on your device to show your signed-in status',
            purpose:
              'Authenticate your session and display the connected Google account in Settings',
          },
          {
            category: 'Device label (device model or platform name)',
            whenCollected: 'Only when syncing to your Google Drive appDataFolder',
            whereStored:
              'Inside your own help-myself-cloud-v1.json file in Google Drive appDataFolder',
            purpose: 'Identify which device wrote the latest cloud backup snapshot',
          },
          {
            category: 'Portable JSON backup files (.json)',
            whenCollected: 'Only when you manually export or import a backup',
            whereStored: 'Your chosen local folder or share destination',
            purpose: 'Let you move or back up your routines and history manually',
          },
        ],
      },
      {
        id: 'google-user-data',
        title: '3. Google Sign-In & Google Drive API Usage',
        paragraphs: [
          'If you choose to enable automatic cloud backup, Help Myself uses Google Sign-In and the Google Drive API directly from your device over HTTPS.',
        ],
        subheadings: [
          {
            title: 'Requested OAuth Scopes',
            bullets: [
              'openid, userinfo.email, userinfo.profile: Retrieves your Google user identifier, email address, display name, and profile photo URL so you know which account is connected for sync.',
              'https://www.googleapis.com/auth/drive.appdata: Grants access exclusively to a hidden, app-specific folder (appDataFolder) in your own Google Drive to create, read, update, and delete a single backup file named help-myself-cloud-v1.json.',
            ],
          },
          {
            title: 'What We Do Not Access',
            paragraphs: [
              'Help Myself does not request broad Google Drive permissions. The App cannot view, search, read, modify, or delete any personal files, documents, folders, or photos stored in your regular Google Drive.',
            ],
          },
        ],
      },
      {
        id: 'limited-use',
        title: '4. Google API Services User Data Policy (Limited Use)',
        paragraphs: [
          "Help Myself's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements:",
        ],
        bullets: [
          'Google user data is used solely to provide and maintain the user-facing cloud backup and account display features inside Help Myself.',
          'We never sell Google user data, never share or transfer it to third parties or data brokers, and never use it for personalized advertising, profiling, or marketing.',
          'We never use Google Drive or Google Sign-In data to train generalized artificial intelligence (AI) or machine learning (ML) models.',
          'No human (including the developer) can read your appDataFolder backup file unless you manually export a JSON file and email it to support yourself.',
        ],
        links: [
          {
            label: 'Google API Services User Data Policy',
            url: 'https://developers.google.com/terms/api-services-user-data-policy',
          },
        ],
      },
      {
        id: 'permissions',
        title: '5. Device Permissions',
        paragraphs: [
          'Help Myself requests only the permissions required for its timer and backup features:',
        ],
        bullets: [
          'Notifications (POST_NOTIFICATIONS): Displays focus and rest completion alerts with quick action buttons.',
          'Alarms & Reminders (SCHEDULE_EXACT_ALARM): Ensures scheduled focus and break alarms trigger accurately on time even when your phone is locked.',
          'Run at Startup (RECEIVE_BOOT_COMPLETED): Restores previously scheduled focus and break alarms automatically if your device restarts.',
          'Short Wake Lock (WAKE_LOCK): Temporarily holds a partial wake lock (up to 18 seconds) while speaking background voice announcements on locked screens.',
          'Vibration & Audio Settings (VIBRATE, MODIFY_AUDIO_SETTINGS): Plays alarm chimes and haptic feedback according to your in-app preferences.',
          'Network Access (INTERNET, ACCESS_NETWORK_STATE): Used only when you sign in with Google or sync/delete your backup in Google Drive. Core offline timer features do not require internet access.',
        ],
        highlight:
          'Help Myself does not request microphone, camera, contacts, location, or broad file storage permissions.',
      },
      {
        id: 'sharing-security',
        title: '6. Data Sharing, Retention & Security',
        bullets: [
          'No Server Collection: Your focus profiles, settings, and session logs remain on your device and, if enabled by you, in your personal Google Drive appDataFolder. Nothing is transmitted to developer-operated servers.',
          'Encryption in Transit: All communication with Google Sign-In and the Google Drive v3 API occurs over encrypted HTTPS (TLS) connections.',
          'Retention: Local data stays on your device until you clear history or uninstall the App. Cloud backup data stays in your Google Drive appDataFolder until you delete it using the instructions below.',
        ],
      },
      {
        id: 'data-deletion',
        title: '7. Account & Data Deletion',
        paragraphs: [
          'You have full control over both your Google Cloud backup and your local device data:',
        ],
        subheadings: [
          {
            title: 'Option A: Delete Cloud Backup & Disconnect Google (Inside the App)',
            orderedSteps: [
              'Open Help Myself and go to the Settings tab.',
              'Under Account & Cloud Sync, tap Delete Cloud Backup & Disconnect.',
              'Confirm the prompt. The App will permanently delete help-myself-cloud-v1.json from your Google Drive appDataFolder and revoke its OAuth access token.',
            ],
            paragraphs: [
              'Note: Deleting your cloud backup switches the app to offline Guest Mode while keeping your local data on the device unless you also delete local data below.',
            ],
          },
          {
            title: 'Option B: Revoke Access from Google Account Settings',
            paragraphs: [
              'You can also revoke Help Myself access anytime at myaccount.google.com/permissions, and clear hidden app data for Help Myself from Google Drive settings (Settings -> Manage Apps -> Help Myself -> Delete hidden app data).',
            ],
          },
          {
            title: 'Option C: Delete Local Device Data',
            bullets: [
              'Session History Only: Open the Stats tab and tap Clear History.',
              'All Local App Data: Uninstall Help Myself from your device or clear app storage in Android System Settings.',
            ],
          },
        ],
        links: [
          {
            label: 'Manage Google Permissions (myaccount.google.com/permissions)',
            url: 'https://myaccount.google.com/permissions',
          },
        ],
      },
      {
        id: 'children',
        title: "8. Children's Privacy",
        paragraphs: [
          'Help Myself is a general productivity tool and is not directed to children under the age of 13 (or the minimum age required by applicable local law). We do not knowingly collect personal information from children on any developer server.',
        ],
      },
      {
        id: 'changes',
        title: '9. Changes to This Policy & Contact',
        paragraphs: [
          'We may update this Privacy Policy from time to time to reflect app improvements or legal requirements. Any updates will be posted with an updated Effective Date.',
          'Developer: Sagor Majomder · Email: sagormajomder@gmail.com · Application: Help Myself (com.sagormajomder.helpmyself)',
        ],
      },
    ],
  },
  bn: {
    title: 'Help Myself — প্রাইভেসি পলিসি',
    eyebrow: 'আইনি তথ্য ও ডেটা নিরাপত্তা',
    effectiveDateLabel: 'কার্যকর তারিখ',
    effectiveDateValue: 'December 7, 2026',
    packageLabel: 'অ্যাপ প্যাকেজ',
    packageValue: 'com.sagormajomder.helpmyself',
    developerLabel: 'ডেভেলপার',
    developerValue: 'Sagor Majomder',
    contactLabel: 'যোগাযোগ',
    contactEmail: 'sagormajomder@gmail.com',
    sections: [
      {
        id: 'overview',
        title: '১. সারসংক্ষেপ (Overview)',
        paragraphs: [
          'এই প্রাইভেসি পলিসি ব্যাখ্যা করে Help Myself ("অ্যাপ", প্যাকেজ আইডি com.sagormajomder.helpmyself), যার ডেভেলপার Sagor Majomder, কীভাবে আপনার তথ্য পরিচালনা করে। Help Myself একটি লোকাল-ফার্স্ট ফোকাস টাইমার, রুটিন শিডিউলার এবং অ্যালার্ম অ্যাপ, যা আপনার গোপনীয়তা রক্ষার জন্য তৈরি।',
        ],
        highlight:
          'গুরুত্বপূর্ণ তথ্য: Help Myself ডেভেলপারের কোনো ব্যাকএন্ড সার্ভার ছাড়াই চলে, কোনো বিজ্ঞাপন দেখায় না এবং এতে কোনো থার্ড-পার্টি অ্যানালিটিক্স, ক্র্যাশ-ট্র্যাকিং বা অ্যাড SDK নেই। Google দিয়ে সাইন-ইন সম্পূর্ণ ঐচ্ছিক।',
      },
      {
        id: 'data-we-access',
        title: '২. আমরা যে ডেটা ব্যবহার ও সংরক্ষণ করি',
        paragraphs: [
          'আপনি Guest Mode ব্যবহার করছেন নাকি ঐচ্ছিক Google Cloud Sync চালু করেছেন তার ওপর ভিত্তি করে অ্যাপ নিচের তথ্যগুলো পরিচালনা করে:',
        ],
        dataTable: [
          {
            category: 'ফোকাস রুটিন (দৈনিক সময়সীমা ও মোট সময় প্রোফাইল), অ্যাপ সেটিংস এবং সেশন হিস্ট্রি লগ',
            whenCollected: 'সবসময় (অ্যাপ ব্যবহারের সময়)',
            whereStored:
              'আপনার ডিভাইসে (SQLite ও লোকাল কী-ভ্যালু স্টোরেজ), এবং ঐচ্ছিকভাবে আপনার Google Drive appDataFolder-এ',
            purpose:
              'টাইমার চালানো, অ্যালার্ম শিডিউল করা, ৭ দিনের পরিসংখ্যান/স্ট্রিক দেখানো এবং ডিভাইসগুলোর মধ্যে সিঙ্ক/ব্যাকআপ করা',
          },
          {
            category:
              'Google অ্যাকাউন্টের সাধারণ প্রোফাইল (User ID, নাম, ইমেইল ঠিকানা, প্রোফাইল ছবির URL)',
            whenCollected: 'শুধুমাত্র Continue with Google বা Sign in with Google চাপলে',
            whereStored: 'আপনার সাইন-ইন অবস্থা দেখাতে লোকালি ডিভাইসে',
            purpose: 'সেশন যাচাই করা এবং Settings-এ সংযুক্ত Google অ্যাকাউন্ট প্রদর্শন করা',
          },
          {
            category: 'ডিভাইস লেবেল (ডিভাইসের মডেল বা প্ল্যাটফর্মের নাম)',
            whenCollected: 'শুধুমাত্র Google Drive appDataFolder-এ সিঙ্ক করার সময়',
            whereStored: 'আপনার Google Drive appDataFolder-এর help-myself-cloud-v1.json ফাইলের ভেতরে',
            purpose: 'কোন ডিভাইস থেকে সর্বশেষ ক্লাউড ব্যাকআপ সেভ হয়েছে তা চিহ্নিত করা',
          },
          {
            category: 'পোর্টেবল JSON ব্যাকআপ ফাইল (.json)',
            whenCollected: 'শুধুমাত্র ম্যানুয়ালি ব্যাকআপ এক্সপোর্ট বা ইমপোর্ট করলে',
            whereStored: 'আপনার নির্বাচিত ফোল্ডার বা শেয়ার গন্তব্যে',
            purpose: 'ম্যানুয়ালি রুটিন ও হিস্ট্রি ব্যাকআপ বা স্থানান্তর করার জন্য',
          },
        ],
      },
      {
        id: 'google-user-data',
        title: '৩. Google Sign-In ও Google Drive API ব্যবহার',
        paragraphs: [
          'আপনি যদি অটোমেটিক ক্লাউড ব্যাকআপ চালু করেন, তবে Help Myself আপনার ডিভাইস থেকে সরাসরি HTTPS-এর মাধ্যমে Google Sign-In এবং Google Drive API ব্যবহার করে।',
        ],
        subheadings: [
          {
            title: 'অনুরোধকৃত OAuth স্কোপ (Scopes)',
            bullets: [
              'openid, userinfo.email, userinfo.profile: কোন Google অ্যাকাউন্ট সিঙ্কের জন্য যুক্ত তা দেখাতে আপনার ইউজার আইডি, ইমেইল, নাম ও প্রোফাইল ছবি সংগ্রহ করে।',
              'https://www.googleapis.com/auth/drive.appdata: শুধুমাত্র আপনার Google Drive-এর একটি গোপন অ্যাপ-নির্দিষ্ট ফোল্ডারে (appDataFolder) help-myself-cloud-v1.json নামের একটি ব্যাকআপ ফাইল তৈরি, পড়া, আপডেট ও মুছে ফেলার অনুমতি নেয়।',
            ],
          },
          {
            title: 'আমরা যা অ্যাক্সেস করি না',
            paragraphs: [
              'Help Myself আপনার সাধারণ Google Drive-এর কোনো অনুমতি চায় না। অ্যাপটি আপনার Drive-এ থাকা কোনো ব্যক্তিগত ফাইল, ডকুমেন্ট, ফোল্ডার বা ছবি দেখতে, খুঁজতে, পড়তে, পরিবর্তন করতে বা মুছতে পারে না।',
            ],
          },
        ],
      },
      {
        id: 'limited-use',
        title: '৪. Google API Services User Data Policy (Limited Use)',
        paragraphs: [
          'Google API থেকে প্রাপ্ত তথ্য ব্যবহারের ক্ষেত্রে Help Myself Google API Services User Data Policy এবং Limited Use নীতিমালা মেনে চলে:',
        ],
        bullets: [
          'Google ইউজার ডেটা শুধুমাত্র Help Myself-এর ভেতরে ক্লাউড ব্যাকআপ ও অ্যাকাউন্ট প্রদর্শন ফিচার প্রদানের জন্য ব্যবহৃত হয়।',
          'আমরা কখনোই Google ইউজার ডেটা বিক্রি করি না, কোনো তৃতীয় পক্ষ বা ডেটা ব্রোকারের কাছে শেয়ার করি না এবং বিজ্ঞাপন, প্রোফাইলিং বা মার্কেটিংয়ের কাজে ব্যবহার করি না।',
          'আমরা কখনোই Google Drive বা Google Sign-In ডেটা দিয়ে AI বা ML মডেল প্রশিক্ষণ দিই না।',
          'আপনি নিজে JSON এক্সপোর্ট করে সাপোর্টে না পাঠালে ডেভেলপারসহ কোনো মানুষ আপনার appDataFolder ব্যাকআপ ফাইল পড়তে পারেন না।',
        ],
        links: [
          {
            label: 'Google API Services User Data Policy',
            url: 'https://developers.google.com/terms/api-services-user-data-policy',
          },
        ],
      },
      {
        id: 'permissions',
        title: '৫. ডিভাইস পারমিশনসমূহ',
        paragraphs: [
          'Help Myself শুধুমাত্র টাইমার ও ব্যাকআপ ফিচারের জন্য প্রয়োজনীয় পারমিশনগুলো চায়:',
        ],
        bullets: [
          'Notifications (POST_NOTIFICATIONS): কুইক অ্যাকশন বাটনসহ ফোকাস ও রেস্ট শেষ হওয়ার অ্যালার্ট দেখায়।',
          'Alarms & Reminders (SCHEDULE_EXACT_ALARM): ফোন লক থাকলেও ঠিক সময়ে নির্ধারিত ফোকাস ও বিরতির অ্যালার্ম বাজা নিশ্চিত করে।',
          'Run at Startup (RECEIVE_BOOT_COMPLETED): ফোন রিস্টার্ট হওয়ার পর পূর্বে নির্ধারিত ফোকাস ও বিরতির অ্যালার্ম স্বয়ংক্রিয়ভাবে রিস্টোর করে।',
          'Short Wake Lock (WAKE_LOCK): স্ক্রিন লক থাকা অবস্থায় ব্যাকগ্রাউন্ড ভয়েস অ্যানাউন্সমেন্ট সম্পূর্ণ হওয়া পর্যন্ত স্বল্প সময়ের জন্য (সর্বোচ্চ ১৮ সেকেন্ড) ডিভাইস সক্রিয় রাখে।',
          'Vibration & Audio Settings (VIBRATE, MODIFY_AUDIO_SETTINGS): আপনার ইন-অ্যাপ সেটিংস অনুযায়ী অ্যালার্ম সাউন্ড ও ভাইব্রেশন চালায়।',
          'Network Access (INTERNET, ACCESS_NETWORK_STATE): শুধুমাত্র Google দিয়ে সাইন-ইন বা Google Drive ব্যাকআপ সিঙ্ক/ডিলিট করার সময় ব্যবহৃত হয়। মূল অফলাইন টাইমার ইন্টারনেট ছাড়াই চলে।',
        ],
        highlight:
          'Help Myself কখনোই মাইক্রোফোন, ক্যামেরা, কন্টাক্টস, লোকেশন বা স্টোরেজ পারমিশন চায় না।',
      },
      {
        id: 'sharing-security',
        title: '৬. ডেটা শেয়ারিং, সংরক্ষণ ও নিরাপত্তা',
        bullets: [
          'সার্ভার সংগ্রহ নেই: আপনার ফোকাস প্রোফাইল, সেটিংস ও সেশন লগ আপনার ডিভাইসে এবং আপনি চালু করলে আপনার ব্যক্তিগত Google Drive appDataFolder-এ থাকে। ডেভেলপারের কোনো সার্ভারে কিছুই পাঠানো হয় না।',
          'ট্রানজিটে এনক্রিপশন: Google Sign-In ও Google Drive v3 API-এর সাথে সব যোগাযোগ এনক্রিপ্টেড HTTPS (TLS)-এর মাধ্যমে হয়।',
          'সংরক্ষণকাল: আপনি হিস্ট্রি না মোছা বা অ্যাপ আনইনস্টল না করা পর্যন্ত লোকাল ডেটা ডিভাইসে থাকে। ক্লাউড ব্যাকআপ আপনি নিচের নিয়মে ডিলিট না করা পর্যন্ত appDataFolder-এ থাকে।',
        ],
      },
      {
        id: 'data-deletion',
        title: '৭. অ্যাকাউন্ট ও ডেটা ডিলিশন',
        paragraphs: [
          'Google Cloud ব্যাকআপ এবং ডিভাইসের লোকাল ডেটা উভয়ের ওপরই আপনার পূর্ণ নিয়ন্ত্রণ রয়েছে:',
        ],
        subheadings: [
          {
            title: 'অপশন A: অ্যাপের ভেতর থেকে ক্লাউড ব্যাকআপ মুছুন ও Google ডিসকানেক্ট করুন',
            orderedSteps: [
              'Help Myself খুলে Settings ট্যাবে যান।',
              'Account & Cloud Sync অংশে "ক্লাউড ব্যাকআপ মুছুন ও ডিসকানেক্ট" ট্যাপ করুন।',
              'কনফার্ম করলে অ্যাপ স্থায়ীভাবে আপনার Google Drive appDataFolder থেকে help-myself-cloud-v1.json মুছে ফেলবে এবং OAuth টোকেন বাতিল করবে।',
            ],
            paragraphs: [
              'বি.দ্র.: ক্লাউড ব্যাকআপ মুছলে অ্যাপ অফলাইন গেস্ট মোডে চলে যাবে এবং নিচের মতো আলাদাভাবে না মুছলে ডিভাইসের লোকাল ডেটা থেকে যাবে।',
            ],
          },
          {
            title: 'অপশন B: Google Account Settings থেকে অনুমতি বাতিল করুন',
            paragraphs: [
              'আপনি চাইলে যেকোনো সময় myaccount.google.com/permissions থেকে Help Myself-এর অ্যাক্সেস বাতিল করতে এবং Google Drive সেটিংস (Settings -> Manage Apps -> Help Myself -> Delete hidden app data) থেকে গোপন অ্যাপ ডেটা মুছে ফেলতে পারেন।',
            ],
          },
          {
            title: 'অপশন C: ডিভাইসের লোকাল ডেটা মুছুন',
            bullets: [
              'শুধু সেশন হিস্ট্রি: Stats ট্যাবে গিয়ে "হিস্ট্রি মুছুন" ট্যাপ করুন।',
              'সব লোকাল ডেটা: ডিভাইস থেকে Help Myself আনইনস্টল করুন অথবা Android System Settings থেকে অ্যাপ স্টোরেজ ক্লিয়ার করুন।',
            ],
          },
        ],
        links: [
          {
            label: 'Google পারমিশন পরিচালনা (myaccount.google.com/permissions)',
            url: 'https://myaccount.google.com/permissions',
          },
        ],
      },
      {
        id: 'children',
        title: '৮. শিশুদের গোপনীয়তা',
        paragraphs: [
          'Help Myself একটি সাধারণ প্রোডাক্টিভিটি টুল এবং এটি ১৩ বছরের কম বয়সী শিশুদের (বা প্রযোজ্য আইনি ন্যূনতম বয়সের নিচের) জন্য নির্মিত নয়। আমরা জেনেশুনে কোনো ডেভেলপার সার্ভারে শিশুদের ব্যক্তিগত তথ্য সংগ্রহ করি না।',
        ],
      },
      {
        id: 'changes',
        title: '৯. পলিসি পরিবর্তন ও যোগাযোগ',
        paragraphs: [
          'অ্যাপের উন্নতি বা আইনি প্রয়োজনে আমরা সময়ে সময়ে এই প্রাইভেসি পলিসি আপডেট করতে পারি। যেকোনো পরিবর্তন নতুন কার্যকর তারিখসহ প্রকাশিত হবে।',
          'ডেভেলপার: Sagor Majomder · ইমেইল: sagormajomder@gmail.com · অ্যাপ্লিকেশন: Help Myself (com.sagormajomder.helpmyself)',
        ],
      },
    ],
  },
};
