# Capacitor Setup

## What this does
- keeps the existing web app unchanged
- copies the static app into `dist/`
- uses Capacitor as a native wrapper for iOS and Android

## Install
```bash
npm install
```

## Prepare web bundle
```bash
npm run build:web
```

## Create native projects
```bash
npx cap add ios
npx cap add android
```

## Sync web changes into native projects
```bash
npm run cap:sync
```

## Open native projects
```bash
npm run cap:open:ios
npm run cap:open:android
```

## Next release work
- generate native app icons and splash assets
- test storage persistence inside the native wrapper
- set App Privacy / Data Safety answers from the current local-only data model
- build screenshots from real native runs, not the browser
