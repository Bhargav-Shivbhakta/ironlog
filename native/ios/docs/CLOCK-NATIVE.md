# Clock on the phone: real alarms and timers

Status: **written, not built.** No Xcode was available when this was written, so the Swift has not been compiled or run. The JavaScript bridge and its tests run (`npm test`).

## What exists
| Piece | File | State |
|---|---|---|
| Plugin "HHClockAlarm": AlarmKit path and local-notification path, switchable | `swift/App/ClockAlarmPlugin.swift` | written, not compiled |
| JS bridge: Clock plan records to plugin items, and the `deps.native` interface the web Clock engine uses | `bridge/clock-bridge.js` | tested (`test/clock-bridge.test.js`) |
| Older plain notifications (`HHReminders`) | `swift/App/RemindersPlugin.swift` | unchanged |

## AlarmKit: checked against Apple's documentation
AlarmKit exists on **iOS 26.0 and later**. It schedules alarms and countdown timers that **ring through silent mode and Focus**, with a lock-screen presentation. It needs the `NSAlarmKitUsageDescription` key in Info.plist and the person's permission. On iOS 25 and earlier the plugin uses local notifications, which respect silent mode and Focus, and the web app calls them "reminders", not "alarms". Known community report: scheduling a very large number of alarms can misbehave on some iOS 26.x releases, so the bridge sends only what Clock plans (a repeat is one weekly or daily item; one-off alarms stay within 8 days) and re-syncs on every change.

## Steps for a person with Xcode (not done here)
1. `npm run sync`, open the project, confirm `ClockAlarmPlugin.swift` is in the App target (setup.mjs copies every file in `swift/App`).
2. Info.plist: add `NSAlarmKitUsageDescription`.
3. Lock-screen countdown: add a widget extension with a Live Activity for `AlarmAttributes<ClockAlarmMeta>` (without it the system may dismiss a timer's countdown). The existing `swift/Widget` target is the place.
4. Register the plugin class with the Capacitor view (same way `HHReminders` is registered) and inject `bridge/clock-bridge.js` next to the health bridge.
5. Test on a real iPhone on iOS 26: an alarm rings with the app closed and the phone silent; a timer shows its countdown; switching to "local" gives a notification instead.

## Still open: needs the native app (none started)
The web app now has wake missions (puzzle, steps, typed phrase) and your own sound, both only while the app is open on screen. These need Swift:

| Feature | What it would use | Note |
|---|---|---|
| Smart wake window | Apple Watch extension reading motion (`CoreMotion`) in an extended runtime session of type smart alarm (`WKExtendedRuntimeSession`), ringing at the lightest moment inside e.g. the 30 minutes before the alarm | A phone web page cannot run or sense movement in the night. No sleep-stage claim in the text. |
| Wake missions with the app closed | AlarmKit secondary button opens the app at the mission; the alarm is stopped only there | AlarmKit always lets the system stop an alarm: a mission cannot be forced. |
| Own sound | AlarmKit / notification custom sound file copied into the app's Library/Sounds | iOS limits notification sounds to 30 s. |
| Apple Watch | watchOS target: next alarm, running timer, snooze and stop | |
| Home and lock screen widgets | WidgetKit (`swift/Widget`): next alarm, timer, world clocks | |
| Siri and Shortcuts | App Intents: start timer, set reminder, start focus | |
| Live Activity | ActivityKit for running timer and focus block | Step 3 above. |
| App blocking during focus, Focus filters | FamilyControls entitlement (Apple approval), `SetFocusFilterIntent` | |
| Sleep from Health | HealthKit, see HEALTH-SOURCES.md | |

The same four surfaces for the other two apps: **Pledge** widget (today's promises and streaks), Watch tick, Siri "I kept my pledge", Live Activity for a last-chance countdown, HealthKit steps and sleep for automatic ticks. **Chores** widget (today's plan), Watch tick, Siri "mark the bins done", Live Activity for a timed cleaning run.
