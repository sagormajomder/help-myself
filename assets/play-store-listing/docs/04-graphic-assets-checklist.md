# Google Play Store — Graphic Assets Checklist

Prepare and upload the following graphic assets in **Google Play Console -> Store listing**:

| Asset | Required Size & Format | Generated File(s) in Repo |
| --- | --- | --- |
| **App Icon** | `512 × 512 px`, 32-bit PNG (opaque, max 1024 KB) | [`assets/play-store-listing/images/icon.png`](../images/icon.png) (resized from `assets/images/icon.png`) |
| **Feature Graphic** | `1024 × 500 px`, 24-bit RGB PNG (no alpha, max 15 MB) | [`assets/play-store-listing/images/feature-graphic.png`](../images/feature-graphic.png) |
| **Phone Screenshots** | `1080 × 1920 px` (`9:16`), 24-bit RGB PNG (no alpha, 6 images) | [`assets/play-store-listing/images/phone/`](../images/phone/) (`01`–`06`: Today Timer, Schedule Builder, 3 Focus Modes, Exact Alarms & Bilingual Voice, 7-Day Stats & Streaks, Settings/Sync/Backup/Privacy) |
| **7-inch Tablet Screenshots** | `1215 × 2160 px` (`9:16`, min side ≥ 1080 px), 24-bit RGB PNG (no alpha, 6 images) | [`assets/play-store-listing/images/tablet-7-inch/`](../images/tablet-7-inch/) (`01`–`06`) |
| **10-inch Tablet Screenshots** | `1440 × 2560 px` (`9:16`, min side ≥ 1080 px), 24-bit RGB PNG (no alpha, 6 images) | [`assets/play-store-listing/images/tablet-10-inch/`](../images/tablet-10-inch/) (`01`–`06`) |

> Note: Keep all Play Store graphic assets inside `assets/play-store-listing/` (already excluded from EAS Builds via `.easignore` so they do not increase your `.aab` size).
