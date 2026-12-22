# Home Hub for iPhone (owners only)

A Capacitor 9 shell that loads the **live** Home Hub web app (`https://bhargav-shivbhakta.github.io/ironlog/`) as a real iPhone app,
and adds what a web page cannot do: read Apple Health, show a Today widget, schedule local reminders.
**Status: written on Linux, never compiled or run on an iPhone. Read "What was NOT tested" before trusting anything.**
Nothing here edits the web app (`index.html`, `apps/`, `gym/`, `assets/`, `sw.js`).

## What is in here

| Path | What |
|---|---|
| `capacitor.config.json` | App id, `server.url` = the live site, allowed hosts |
| `www/index.html` | Offline fallback page (Capacitor insists on a local start file) |
| `bridge/health-core.js` | Pure mapping code (sleep merge, de-dup, typed-value protection, Firestore REST encoding). Unit tested |
| `bridge/health-bridge.js` | Runs inside the web view: finds the signed-in Firebase user, calls the Swift plugin, writes to Firestore. Simulated in tests |
| `swift/App/*` | `HHHealth` plugin (HealthKit, read only), `HHReminders` plugin, background delivery, view controller that injects the bridge, `AppDelegate` |
| `swift/Shared/TodayCache.swift` | The App Group cache (app writes, widget reads) |
| `swift/Widget/*` | WidgetKit "Today" widget (small + medium), SF Symbols, no emoji |
| `scripts/setup.mjs` | Copies the Swift files into the generated Xcode project, adds the Health usage text to `Info.plist` |
| `test/*.test.js` | `npm test`: 17 tests, plain `node --test` |
| `docs/HEALTH-DATA-MODEL.md` | Firestore paths and shapes we write, plus the note for the web side |
| `docs/HEALTH-SOURCES.md` | What Garmin, Oura etc. put into Apple Health, and what we read |

## Decisions

1. **Sign-in: nothing special needed.** The web app signs in with **email and password** (`assets/app.js`, `signInWithEmailAndPassword`), no Google popup, no redirect.
   That works inside WKWebView. The Firebase session lives in the web view's IndexedDB for the `github.io` origin, so you stay signed in between launches.
   If a Google or Apple button is ever added to the web app, popups and redirects fail in WKWebView: the working method then is a native sign-in plugin that hands a credential to `signInWithCredential`. Not needed today.
2. **No Cloud Function.** The bridge writes straight to Firestore over its REST API with the signed-in user's own ID token, under the same one rule the web app already uses (`users/{uid}/**`). No API key is committed: the page already has the Firebase project id.
3. **Health goes web view to Firestore, in JavaScript**, so the mapping is one tested file. Swift only reads HealthKit and returns plain JSON.
4. **Background delivery refreshes the widget only.** iOS wakes the app when new steps or sleep arrive (about hourly at best). In that wake-up Swift updates the widget cache. The Firestore write happens the next time the app is opened. (Writing from a background wake-up would need a stored refresh token in the Keychain and a second copy of the mapping in Swift. Not worth it for v1.)
5. **Reminders = local notifications**, not alarms. They obey Silent mode and Focus. **AlarmKit exists** (iOS 26+, `AlarmManager`, needs `NSAlarmKitUsageDescription` and a widget extension for countdown presentations, per Apple's "Scheduling an alarm with AlarmKit" sample) but it is new and I could not test it, so it is not built. Next step once the base works.

## Mac steps (exact)

Needs: a Mac, **Xcode** (latest from the App Store, open it once and accept the licence + let it install components), **Node 24 or newer** (Capacitor 9 refuses older; `brew install node` or nodejs.org), your Apple ID signed in under Xcode > Settings > Accounts.

```bash
git pull
cd native/ios
node -v                      # must say v24 or higher
npm install
npm test                     # 17 tests must pass
npx cap add ios              # first time only: generates ios/ (not committed)
npx cap sync ios
node scripts/setup.mjs       # or: npm run sync  (does cap sync + this)
npx cap open ios             # opens Xcode
```

In Xcode (left bar: **App** project, then target **App**):

1. **Add our Swift files.** In the file list, right-click the yellow **App** folder (the one with `AppDelegate.swift`) > *Add Files to "App"...* > pick the new files in `ios/App/App`: `HealthPlugin.swift`, `HealthReader.swift`, `HealthBackground.swift`, `RemindersPlugin.swift`, `BridgeScript.swift`, `TodayCache.swift`. Untick *Copy items*, tick target **App**. (`CapacitorView.swift` and `AppDelegate.swift` were overwritten in place and are already in the project.)
2. **Signing & Capabilities** tab > Team = your **Personal Team** (free Apple ID). Bundle Identifier: `app.homehub.personal` is probably taken by nobody, but if Xcode says it is unavailable change it to something unique like `app.homehub.<yourname>`. Everything else follows from this id.
3. **+ Capability > HealthKit.** Tick **Background Delivery**. Leave *Clinical Health Records* off.
4. **+ Capability > App Groups.** Add `group.` + your bundle id exactly (for the default: `group.app.homehub.personal`).
5. **Add the widget:** File > New > Target > **Widget Extension**. Product name `HomeHubWidget`. Untick *Include Live Activity*, *Include Control*, *Include Configuration App Intent*. Embed in application: App. Click *Activate* if asked.
   - Delete the Swift files Xcode generated in the new `HomeHubWidget` folder (Move to Trash).
   - Right-click that folder > Add Files > the three files in `ios/App/HomeHubWidget` (`HomeHubWidgets.swift`, `TodayWidget.swift`, `TodayCache.swift`), target **HomeHubWidget** only.
   - Select the widget target: Team = same Personal Team; **Minimum Deployments = iOS 17.0**; **+ Capability > App Groups** with the *same* group as step 4. Its bundle id must be `<app id>.something` (Xcode's default `<app id>.HomeHubWidget` is right).
6. Plug in the iPhone (unlock it, tap *Trust*). iPhone: Settings > Privacy & Security > **Developer Mode** > On (restarts the phone). In Xcode pick your iPhone at the top, press **Run**.
7. First launch fails with "Untrusted Developer": iPhone Settings > General > **VPN & Device Management** > your Apple ID > **Trust**. Run again.
8. Long-press the home screen > + > **Home Hub** > Today > add. 
9. **Every 7 days** the free-account signature expires and the app will not open: plug in, press Run again. Data is kept. Free accounts also allow only a few app ids per week; do not delete and recreate the project needlessly.

If you change the web side or the bridge JS: `git pull && cd native/ios && npm run sync`, then Run. If you change only the live web app, nothing to do: the app loads the live site.

## Test checklist (CEO, on the iPhone)

Tick each; note anything that differs.

**Shell and sign-in**
- [ ] App opens and shows the Home Hub sign-in (not the offline page).
- [ ] Sign in with email and password. Pick your profile. Hub loads.
- [ ] Force-quit, reopen: still signed in. Wait a day, open again: still signed in (this is the main sign-in risk).
- [ ] Open Training, Diet, To-Do, Schedule: each loads, taps work, keyboard does not hide inputs, nothing hides under the notch/home bar.
- [ ] Airplane mode: what do you see? (Expected: offline page or a blank frame. Offline use is **not** built, see below.)

**Health**
- [ ] First sign-in: a plain screen "Connect Apple Health?" appears, then Apple's sheet listing Steps, Sleep, Body Mass, Body Fat, Resting Heart Rate, Workouts (plus energy and distance). Allow all.
- [ ] Open Training > Today check-in for today: steps (and last night's sleep, and weight if you weighed) are filled in. *If Training does not show them, see "Web side" in `docs/HEALTH-DATA-MODEL.md`; they are in Firestore regardless.*
- [ ] Type a weight by hand for today, save. Open the app again later (or background and reopen): your typed weight is **not** replaced.
- [ ] Do a workout (Watch or Garmin). Reopen the app: it appears once, not twice. Firebase console > Firestore > `users/<you>/profiles/<you>/healthWorkouts` shows one doc `hk_<uuid>`.
- [ ] Garmin: iPhone Health app > Sharing > Apps > Garmin Connect: write down the exact list of types it shows (this is the authoritative list, see `docs/HEALTH-SOURCES.md`). Do the steps and sleep the app shows match the Health app's totals within a few percent?
- [ ] Health app > Sharing > Apps > Home Hub: shows "Read" only, nothing under "Write".
- [ ] Safari on the Mac > Develop > your iPhone > Home Hub > console: `HomeHubNative.status()` returns `state: "ok"` after a sync; `error` empty. Run `HomeHubNative.syncNow()` to force one.
- [ ] Turn on Low Power Mode and lock the phone for an hour: widget steps still move (background delivery). Expect delays; iOS decides.

**Widget**
- [ ] Today widget (small and medium) shows steps, sleep, next item with SF Symbols; text readable on light and dark; "Updated hh:mm" in medium.
- [ ] Next item matches the next block in your Schedule for today.
- [ ] Open the app, then check the widget updates within a minute.

**Reminders**
- [ ] Safari console: `HomeHubNative.reminders.requestPermission()` then `HomeHubNative.reminders.schedule('t1','Test','', new Date(Date.now()+60000))`. A banner appears in a minute with the phone locked. `HomeHubNative.reminders.cancel('t1')` before it fires cancels it.

## What was NOT tested (I cannot build iOS here)

- **Nothing in Swift has been compiled.** No Xcode, no simulator, no device. Expect a few compile errors on first build (typical: a HealthKit API name or a Swift concurrency warning). Paste them to the team; they are small.
- That Capacitor exposes our plugins on a **remote** page as `window.Capacitor.Plugins.HHHealth` / `HHReminders` (it does for local pages and for `server.url` pages in my reading of its bridge, not run). If `HomeHubNative.status()` shows no activity, check `Capacitor.Plugins` in the Safari console first.
- The injected script firing in the Hub's main frame and finding `firebase.auth().currentUser` (the web app uses the Firebase compat SDK; the bridge waits up to 4 minutes after launch, then on every return to foreground).
- Whether a **free Apple ID** can enable **App Groups** and **HealthKit Background Delivery**. Apple's capability table could not be read by my tools. If App Groups is refused, the widget cannot get data: you need the paid programme ($99/yr) or we drop the widget for now. If Background Delivery is refused, untick it; the app still syncs on open.
- Session persistence in the web view over days (ITP / storage eviction).
- Offline use. A service worker does not run for `server.url` pages unless the host is declared app-bound (`WKAppBoundDomains`, which limits navigation). Not done. The offline page is shown instead.
- Real data: Garmin, Oura, Apple Watch. No real Health sample was ever read. The mapping is tested only on invented samples.
- The Firestore REST write against the real project and rules. Tested against a fake that mimics the typed-value format and `updateMask`.
- Foreground banners for reminders while the app is open (Capacitor's own notification delegate decides; likely not shown).
- Anything about the Apple Watch, App Store review, or privacy labels.

## Known risks

1. **New Firestore rules would block this.** `firestore.rules` in the repo (marked NOT DEPLOYED) makes `profiles/...` read-only. If that file is deployed, health writes fail with 403 until a new kind for health data is added there. See `docs/HEALTH-DATA-MODEL.md`.
2. **Two sleep implementations** (JS for Firestore, Swift for the widget) must agree. The rule is written in both files; sleep totals may differ slightly between widget and app.
3. **7-day re-signing** and free-account limits (Apple caps how many app ids a free account can create per week; the widget extension needs its own id).
4. Training's check-in form saves with a full overwrite (`set`), which drops our `healthSrc` marker. After you press Save on a prefilled day, the values count as typed and are never replaced again. That is the safe direction.
5. Resting heart rate only arrives if the writing app writes that type (see `docs/HEALTH-SOURCES.md`). Garmin: probably not.

## Schedule and Budget: Live Activities and widgets (not built)

A web app cannot make either, so they belong to this shell. Nothing below is written or tested.

- **Schedule widget** (WidgetKit, a second kind beside "Today"): now block, next block, time left (`Text(timerInterval:)` counts down without reloads). The web app writes today's blocks into the App Group cache the way `TodayCache` does.
- **Schedule Live Activity** (ActivityKit): the running block or focus session on the Lock Screen and Dynamic Island. Start it from the app when a focus session starts; `staleDate` = the block's end. Ticking from it needs an App Intent that writes a queued tick for the web app to apply.
- **Budget widget**: left to spend and the next bill. Amounts must be hidden on the Lock Screen (`privacySensitive()`).
- Needs: the Widget Extension target of step 5 with *Include Live Activity*, `NSSupportsLiveActivities` in the app's Info.plist, and a small Capacitor bridge method to start, update and end an activity.

## Water and Skin: Watch, Lock Screen and Apple Health (not built)

A web app cannot make any of these. Nothing below is written or tested, except where said.

- **Apple Health, water:** reading is written (`HealthPlugin.waterByDay`, not compiled; the Health permission text does not mention water yet). Writing is not written: a `writeWater({drinks:[{id, ml, at, caffeineMg}]})` method saving `dietaryWater` and `dietaryCaffeine` samples, with the drink id as `HKMetadataKeySyncIdentifier` so an edit or Undo replaces or removes the same sample. Imports must skip samples written by this app, or a drink counts twice.
- **Watch (Water):** app and complications with the day's total, three add buttons, and a queue the phone applies. **Watch (Skin):** tonight's steps with tick and the wait timer.
- **Lock Screen, Home Screen, Control Centre widgets:** Water total with an add button (App Intent that queues a drink); Skin next step and streak. Amounts are fine on the Lock Screen; Skin product names are not (`privacySensitive()`).
- **Live Activity:** the Skin wait timer.
- **Siri and Shortcuts:** "log a glass of water" as an App Intent on the same queue.
- **Reminders while the app is closed:** Water drink times and Skin routine times through `HHReminders`.
- **Face ID** on Skin photos.

## Calendar: what only a native app can do (not built)

The web Calendar cannot do these; each needs Swift in this shell:

- Home Screen and Lock Screen widgets for the next event and the month (WidgetKit, same App Group cache as Today).
- Apple Watch app and complications.
- Menu bar and Dock quick view on the Mac.
- Reminders that fire on arriving at or leaving a place (Core Location region triggers).
- "Leave now" from live traffic while the app is closed (MapKit ETA in a background task).
- Siri, Shortcuts and Spotlight entries for events (App Intents).
- Reading the phone's own calendars without an account sign-in (EventKit).

