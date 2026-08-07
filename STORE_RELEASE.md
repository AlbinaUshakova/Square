# Squared Daily — Store Release Checklist

This branch prepares Squared Daily for App Store and Google Play submission.

## Public URLs

- App: https://squared-daily.vercel.app/
- Privacy Policy: https://squared-daily.vercel.app/privacy.html
- Support: https://squared-daily.vercel.app/support.html

Use these URLs in App Store Connect and Google Play Console. Confirm the Privacy Policy and Support URLs resolve from the production deployment before submission.

## Toolchain

- Node.js 22 (`.nvmrc`)
- Capacitor 8.4.2
- Android compile/target SDK 36
- Android min SDK 24
- iOS platform 15.0+

## Before building

Run on a machine with Node.js 22 and network access:

```bash
npm install
npm run cap:sync
```

Commit the newly generated `package-lock.json` after `npm install`.

## Android

1. Install Android SDK 36 and a compatible Android Studio/JDK 17 setup.
2. Run `npm run cap:open:android`.
3. Verify app ID: `com.albinaushakova.square`.
4. Verify version: `versionCode 1`, `versionName 1.0` for the first release.
5. Create a release signing key and configure release signing outside the repository/secrets-safe workflow.
6. Build a signed Android App Bundle (`.aab`).
7. Test the release build on at least one physical Android device.
8. Complete Google Play Data safety using the current behavior: tasks/history/templates are stored locally and are not sent to a backend.
9. Set Privacy Policy URL to `https://squared-daily.vercel.app/privacy.html`.
10. Use `https://squared-daily.vercel.app/support.html` as the public support destination where applicable.

## iOS

1. Use Xcode 26+ / current App Store-supported SDK.
2. Run `npm run cap:open:ios`.
3. In the App target, set iOS Deployment Target to 15.0 if Xcode still shows the older generated project value.
4. Verify bundle ID: `com.albinaushakova.square`.
5. Verify Marketing Version `1.0` and Build `1`.
6. Select the correct Apple Developer Team and automatic signing.
7. Run `pod install` / `npx cap sync ios` as needed after dependency installation.
8. Archive a Release build and validate it in Xcode before upload.
9. Complete App Privacy as no data collected only while the app continues to keep user task data on-device and no analytics/ads/backend SDKs are added.
10. Set Privacy Policy URL to `https://squared-daily.vercel.app/privacy.html` and Support URL to `https://squared-daily.vercel.app/support.html` in App Store Connect.

## Store assets still needed

- Final store name / subtitle or short description
- App Store description
- Google Play short and full descriptions
- App Store screenshots for required device sizes
- Google Play phone screenshots
- Google Play feature graphic (1024×500)
- Final app icon verification on both platforms
- Category, age/content ratings, territories and pricing

## Release smoke test

Before submission, confirm:

- Add/edit/delete/complete tasks works
- New-day carryover works
- Stats/history work across app restart
- Typical tasks library persists
- Privacy and Support links open
- App works offline after installation
- No debug UI or developer-only copy is visible
- No unexpected permission prompts appear
- Fresh install and upgrade install both work
