# Square Release QA Checklist

## Devices
- iPhone Safari
- Installed iPhone PWA
- Android Chrome
- Installed Android PWA
- Desktop Safari
- Desktop Chrome

## Layout
- no horizontal scroll at 360 px
- no horizontal scroll at 390 px
- square cells stay square
- long Russian and English task names do not break in the middle of a word
- tap targets stay at least 44x44 px

## Core Flow
- add task
- complete task by tapping cell
- remove task with x
- undo removal
- fill square completely
- clear a line
- win a day

## History / Stats
- empty stats state is readable
- chart selects a day correctly
- recent days list opens day details
- no-activity day does not open broken detail state
- 21-day retention removes older days

## PWA
- install prompt / install flow works
- standalone launch works
- offline shell loads
- service worker updates after deploy

## Accessibility
- focus-visible is visible
- Escape closes modal dialogs
- close buttons return focus correctly
- done cells remain legible
