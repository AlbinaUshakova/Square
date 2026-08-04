# Square Publish Checklist

## Before deploy
- run `node --check app.js`
- confirm `manifest.json` points to `icon-192.png` and `icon-512.png`
- confirm `sw.js` cache list includes `index.html`, `privacy.html`, `support.html`, `styles.css`, `app.js`, and icons
- confirm `privacy.html` and `support.html` open without errors

## GitHub Pages deploy
- push the latest branch to GitHub
- open repository `Settings -> Pages`
- confirm the selected branch and folder are correct
- wait for Pages to finish deployment
- open the public Pages URL

## PWA validation on phone
- open the public URL in Safari on iPhone
- open the public URL in Chrome on Android
- verify icon, theme color, and splash look correct
- install the app to the home screen
- reopen from the installed icon
- verify standalone launch works
- verify saved tasks persist after relaunch

## Offline validation
- open the deployed app once while online
- switch the phone to airplane mode
- reopen the installed app
- verify the shell still opens
- verify `Square`, `Stats`, `Library`, `Privacy`, and `Support` pages still load from cache

## Release endpoints
- privacy URL: `/privacy.html`
- support URL: `/support.html`

## Store submission prep
- verify the public support contact is correct on `support.html`
- use the final public privacy URL in store forms
- use the final public support URL in store forms
- capture final screenshots from the deployed build, not localhost
