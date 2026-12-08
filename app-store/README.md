# 3² Day · App Store release handoff

Prepared December 8, 2026. **Not uploaded and not ready to submit yet.**

## What is prepared

- iOS app name: **3² Day**, pronounced “three squared day”; 3² = nine cells.
- Stable bundle ID: `com.albinaushakova.square`. Keep this identifier and the current storage keys when renaming. The repository and live web address remain unchanged.
- Version **1.0.0**, build **1**, iPhone and iPad, iOS 14.0 and later.
- A new opaque RGB **1024 × 1024** 3² icon, matching web icons, and a neutral launch background.
- A shared `Square` Xcode scheme and app privacy manifest included in Resources.
- Local bundled web assets. Native mode skips PWA installation and service-worker registration.
- Bundled Support and Privacy pages, visible links from Home, and return navigation.
- English [store metadata](metadata.en-US.json), [review notes](review-notes.en-US.txt), [privacy/rating answers](privacy-and-rating.md), and [native screenshot plan](screenshots.md).

## Verification actually completed

- **28/28 task and integration-mode tests passed**, including carryover, nine-cell limits, line counts, editing, deletion, and native/PWA guards.
- `npm run build:web` and native asset copying completed. Source, dist, and native bundle hashes matched in `npm run ios:check`.
- iOS property lists and Xcode project passed `plutil -lint`.
- `xcodebuild -list -json -project ios/App/App.xcodeproj` recognized the project, App target, and Square scheme.
- **Unsigned native iOS Release build succeeded in GitHub Actions**, using Xcode **26.6 / iOS SDK 26.5**. Full dependency sync, all 28 tests, source preflight, compilation, and bundle validation passed in [run 47993584072](https://github.com/AlbinaUshakova/Square/actions/runs/47993584072) for commit `9f8625346679ac9aa5e9d61223183a89f8f5e122`. The workflow is read-only and does not sign, upload, or publish the app.
- Xcode **26.3** is installed locally; local build/Simulator services are restricted in this execution environment.
- Preview browser checks passed at **390 × 844**, **820 × 700**, and **1440 × 900** for Home, plus Privacy at **320 × 568**. Grid and compact Start remained visible with no horizontal overflow. Support/Privacy return links worked. A fictional task was added, edited, completed, persisted across reload, and counted in Stats on an isolated preview origin. These are web checks, not native device QA.
- CI emitted non-blocking warnings from Capacitor/Cordova's deprecated WKProcessPool API, an Xcode runner search path, and the existing CocoaPods embed-script dependency analysis. No compiler error was reported.

## Open blockers

1. **Apple Developer Program membership is not active.** The account holder must enroll, verify identity, accept Apple's agreements, and pay Apple's membership charge. Do not purchase or accept agreements on the user's behalf.
2. **Name availability is unconfirmed.** The user selected 3² Day. No exact app match was found in indexed web searches, but the public App Store search returned an error. Create the App Store Connect record to check whether Apple accepts this exact title and superscript character. This is not a trademark clearance or a reservation.
3. **Signing and native runtime are unverified.** The unsigned Release compilation succeeded on GitHub's Mac runner. Locally, Xcode cannot write its default DerivedData folder or connect to CoreSimulatorService, so no device/Simulator launch was verified here. A successful native compile is not a signed archive, IPA, TestFlight upload, or runtime test.
4. **Real native screenshots and device QA are pending.** See the screenshot plan. Do not submit browser screenshots as if they were captured from the iOS app.
5. **Account-holder fields are pending:** verified legal seller name, copyright holder, age-rating questionnaire confirmation, territories and EU trader disclosure where required. Do not infer these from a nickname or residency context.

## Reproduce and finish

```sh
npm ci
npm test
npm run ios:sync
npm run ios:check
npm run ios:build
npm run cap:open:ios
```

If sync fails only at the final automatic Xcode clean after Pods install, fix the local Xcode build-directory issue and rerun the full sync. To copy later web-only changes without dependency changes:

```sh
npm run build:web
npx --no-install cap copy ios
npm run ios:check
```

In Xcode, select the **Square** scheme and **App** target. Under Signing & Capabilities, choose the enrolled account's Team and keep automatic signing. Run on an iPhone simulator and iPad, then a real iPhone. Check keyboard editing, rotation and safe areas, offline cold launch, force-quit persistence, next-day carryover, stats, library, VoiceOver, larger text, and Support/Privacy return links. Do not claim store accessibility support before testing it.

After native checks pass, create the App Store Connect app with the exact bundle ID and selected name. Set the price to Free; there are no in-app purchases or subscriptions. Use the prepared metadata and public Support/Privacy URLs. Apple must accept the name; if it does not, choose a new title with the user rather than silently substituting one.

With signing configured, archive using Product → Archive or:

```sh
npm run ios:archive
xcodebuild -exportArchive -archivePath app-store/build/ThreeSquaredDay.xcarchive -exportPath app-store/build/export -exportOptionsPlist app-store/ExportOptions.plist
```

Inspect archive signing and the Xcode privacy report. Validate and upload through Organizer, test in TestFlight, capture and review real screenshots, complete the current privacy/rating/compliance questions, then submit for review. The export command prepares files; it does not submit the app for review. Apple's review decision, including minimum-functionality guideline 4.2, remains Apple's decision; the bundled planner's real offline utility and working task/history features need to be demonstrated.

## Public links and primary references

- App: https://squared-daily.vercel.app/
- Support: https://squared-daily.vercel.app/support.html
- Privacy: https://squared-daily.vercel.app/privacy.html
- Enrollment: https://developer.apple.com/programs/enroll/
- Current SDK baseline: https://developer.apple.com/support/upcoming-requirements/requirement-20260428a
- App name and account fields: https://developer.apple.com/help/app-store-connect/reference/app-information/app-and-compliance-information
- Review guidelines: https://developer.apple.com/app-store/review/guidelines/
