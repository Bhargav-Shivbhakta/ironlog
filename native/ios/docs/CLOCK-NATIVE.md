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

## Not native-possible in the web app, still open
App blocking during focus, Focus-mode filters, wake missions, a smart wake window, Apple Watch, HealthKit sleep: each needs the native app and a decision; none is started.
