# Google Play Console — App Content, Data Safety & Policy Declarations

Use this guide when filling out **Policy -> App content** and **Google Cloud Console** settings for `com.sagormajomder.helpmyself`.

---

## 1. Privacy Policy & Account/Data Deletion URLs

Host `landing-page/` on your HTTPS domain (e.g. GitHub Pages, Cloudflare Pages, Vercel, Netlify):
- **Privacy Policy URL:** `https://<your-domain>/privacy.html`
- **Delete Account / Delete Data URL (Data safety):** `https://<your-domain>/privacy.html#data-deletion`

---

## 2. App Access (For Google Play Reviewers)

- **Selection:** `All functionality in my app is available without any access restrictions` OR `All or some functionality is restricted` -> **Choose:** *All functionality is available without special access* (or provide Guest Mode note below if Google Sign-In is highlighted):
  - **Reviewer Note:**
    > On launch, tap **"Continue as Guest"** to access 100% of core timer, schedule profile, alarm, statistics, and local JSON backup/restore features with no login required. "Continue with Google" is strictly optional for cloud backup into the user's own Google Drive `appDataFolder`.

---

## 3. Ads Declaration

- **Does your app contain ads?** -> **No, my app does not contain ads.**
- Zero ad SDKs, zero third-party analytics, zero crash-reporting SDKs.

---

## 4. Target Audience & Content Rating

- **Target age groups:** `13–15`, `16–17`, `18 and over` (Do **NOT** select under 13, so COPPA/Designed for Families restrictions do not apply; matches Privacy Policy Section 8).
- **Appeals to children?** -> **No**.
- **Content Rating Questionnaire:** Productivity / Utility app with no violence, gambling, UGC, or location sharing -> Expected rating: **Everyone / IARC 3+**.

---

## 5. Data Safety Form Answers

1. **Does your app collect or share any of the required user data types?**
   - **Yes** (if Google Sign-In + Cloud Sync is enabled, Google Play considers user account info & Drive sync data transmitted off-device to Google APIs, even though there is no developer backend).
   - **Is all of the user data collected by your app encrypted in transit?** -> **Yes** (HTTPS / TLS to Google Sign-In & Google Drive v3 API).
   - **Do you provide a way for users to request that their data is deleted?** -> **Yes**:
     - In-app: **Settings -> Account & Cloud Sync -> Delete Cloud Backup & Disconnect**
     - Web URL: `https://<your-domain>/privacy.html#data-deletion`

2. **Data Types to Declare (Only if user enables optional Google Sign-In):**
   - **Personal info -> Name:** Collected (optional), Not shared, Ephemeral/user-controlled, Purpose: App functionality & Account management.
   - **Personal info -> Email address:** Collected (optional), Not shared, Purpose: App functionality & Account management.
   - **Personal info -> User IDs:** Collected (optional), Not shared, Purpose: Account management.
   - **App activity / App info & performance / Files & docs (or App-specific Drive backup):**
     - Focus routines, settings, session logs, and `deviceLabel` are written solely to the user's private Google Drive `appDataFolder` (`help-myself-cloud-v1.json`) for **App functionality (Backup & Sync)**. Not collected on any developer server, not shared with third parties, not used for advertising/analytics.

---

## 6. Exact Alarm Permission (`SCHEDULE_EXACT_ALARM`) Declaration

If Google Play Console prompts for Exact Alarm justification:
- **Permission:** `android.permission.SCHEDULE_EXACT_ALARM`
- **App Category / Use Case:** Focus / Pomodoro timer & routine alarm clock.
- **Justification:**
  > Help Myself is a dedicated focus timer and daily study/work routine alarm app. Users schedule focus and break sessions (e.g., 25/5 Pomodoro or 60/5 blocks) and expect an exact audible chime, notification, and spoken reminder when a focus or break interval ends—even when the device screen is locked or in Doze mode. Users are explicitly prompted in-app with a permission card and can grant or deny "Alarms & reminders" in Android Settings; the app degrades gracefully if denied.

*(Note: `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE` are explicitly blocked in `app.json` because backup/restore uses Android SAF and DocumentPicker.)*

---

## 7. Critical: Google OAuth Production SHA-1 Checklist

Before testing Google Sign-In on Play Store builds:
1. Build and upload your first `.aab` via `npx eas-cli build --platform android --profile production`.
2. In **Google Play Console -> Test and release -> Setup -> App integrity -> App signing**, copy the **SHA-1 certificate fingerprint** of the **App signing key** (NOT only the upload key!).
3. Open **Google Cloud Console -> APIs & Services -> Credentials**, edit your Android OAuth 2.0 Client (`com.sagormajomder.helpmyself`), and add **both**:
   - Play **App signing key SHA-1** (for Play Store users)
   - EAS **Upload key SHA-1** (for local/preview/EAS sideloaded builds)
4. Verify **Google Auth Platform -> Branding** has:
   - Application home page: `https://<your-domain>/`
   - Privacy policy link: `https://<your-domain>/privacy.html`
   - Authorized domain: `<your-domain>`
   - Scope `https://www.googleapis.com/auth/drive.appdata` configured and verified (or test users added while in Testing status).
