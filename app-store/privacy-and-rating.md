# Submission answers for 3² Day

Draft based on the checked-in code and Capacitor 7.6.8. Recheck after any new SDK, network service, account, or notification feature. These answers have not been submitted to Apple.

## App Privacy

Select **Data Not Collected** for the iOS app. Tasks, saved library entries, completion state, and history are stored on the device and are not sent to the developer or another service. No tracking, advertising identifier, analytics, login, payment, or crash-reporting SDK is included. The Capacitor iOS SDK supplies its own privacy manifest; the app manifest is included in the Resources build phase. No Preferences plugin is installed and no required-reason API usage was found in the app's Swift code or the included bridge source. Do not add a UserDefaults reason merely because web localStorage is used.

Privacy policy: https://squared-daily.vercel.app/privacy.html

The online website has hosting request logs; the bundled native UI does not load the website. Optional email support receives what the sender voluntarily includes. Device backups are controlled by the user's OS settings. Review the final Xcode privacy report after archiving, before confirming App Privacy in App Store Connect.

## Permissions and encryption

No camera, microphone, contacts, location, or notification permissions are requested. No App Tracking Transparency prompt is needed with the current no-tracking design. `ITSAppUsesNonExemptEncryption` is false: the app has no proprietary encryption and uses system web/transport services. Reassess if cryptography or an SDK is added.

## Age-rating questionnaire

Current features: no ads, purchases, chat, public user-generated content, unrestricted browsing, violence, gambling, sexual content, drugs, medical advice, or age-restricted content. A user's private task text is not shared content. Mark these absent where Apple asks; Apple calculates the actual age rating. This is a general Productivity app, not an app in the Kids category. Do not claim a final rating before completing the current questionnaire.

## Other account fields

- Price: Free; no subscriptions or in-app purchases.
- Primary language: English (US). The interface is currently English.
- Primary category: Productivity.
- App access: all features available without review credentials.
- Copyright: confirm the legal rights-holder spelling with Albi before submitting.
- Seller name, legal address, EU trader status, and territory availability must come from the account holder. Do not invent or submit legal identity details from a pen name.
- Accessibility declarations: claim only support verified on the final native build. VoiceOver, Larger Text, contrast, and reduced motion must be checked before declaring them in the store.

## Official references checked December 8, 2026

- https://developer.apple.com/app-store/app-privacy-details/
- https://capacitorjs.com/docs/ios/privacy-manifest
- https://developer.apple.com/documentation/Security/complying-with-encryption-export-regulations
- https://developer.apple.com/app-store/review/guidelines/
