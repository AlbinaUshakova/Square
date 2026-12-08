# 3² Day native setup

The native iOS project already exists. Do not run `cap add ios` again.

```sh
npm ci
npm test
npm run ios:sync
npm run ios:check
npm run ios:build
npm run cap:open:ios
```

The shared scheme is `Square`; the displayed name is `3² Day`. The stable bundle ID is `com.albinaushakova.square`. The iOS deployment target is 14.0; release version is 1.0.0, build 1. Xcode 26 or later is required by Apple's current upload rules. Assets are bundled from `dist/`; never set `server.url` in a release configuration.

`ios:check` verifies the source configuration, icon, privacy manifest, and equality of source/dist/native web assets. `ios:build` compiles without signing and does not produce an uploadable IPA. Native behavior still needs device or Simulator verification.

If the CLI sync copies files and installs Pods but fails during its automatic Xcode clean, fix Xcode's local build-directory permissions. Do not interpret the partial sync as a successful build. After source-only web changes, `npm run build:web` followed by `npx --no-install cap copy ios` updates the bundle without changing dependencies. After any plugin/native dependency change, run the full sync successfully.

For submission, follow [the release handoff](app-store/README.md). Android remains available in the repository but is outside this App Store release task.
