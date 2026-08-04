# Square Native Release Next Steps

## 1. Install Capacitor
```bash
npm install
```

## 2. Build the web bundle for native wrappers
```bash
npm run build:web
```

## 3. Add native projects
```bash
npx cap add ios
npx cap add android
```

## 4. Sync the current web app into native projects
```bash
npm run cap:sync
```

## 5. Open native IDE projects
```bash
npm run cap:open:ios
npm run cap:open:android
```

## 6. Finish store packaging
- native icons
- splash screen assets
- store screenshots
- App Privacy form for Apple
- Data Safety form for Google Play
- final support and privacy URLs
