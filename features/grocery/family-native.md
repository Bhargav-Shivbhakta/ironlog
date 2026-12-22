# Siri, Shortcuts and voice add

**Works today (web):** `app/grocery/?add=milk,eggs 2` opens "Check what we heard"; nothing is added until Add is pressed. An iPhone Shortcut named
"Add to grocery list" does it by voice: *Dictate Text* → *URL Encode* → *Open URL* `<site>/app/grocery/?add=[text]`. iOS opens it in Safari, not in the
home-screen app (Safari is signed in separately; the list is the same in the cloud). Android and desktop: share sheet and long-press shortcuts
(`family-manifest.json`, `family-share-sw.js`). In the app, "Say it" (Add → assistant list) uses the browser's speech input where it exists.

**For the native iPhone app (`native/ios`, not written):** an App Intent `AddToGroceryList(items: String)` with `AppShortcutsProvider` phrases
("Add *x* to my Home Hub list") that opens the web view at `app/grocery/?add=…` (keeps the confirm step), or writes through the same engine call
`lineApi.add` when run without opening. Also: a Share Extension handing text to the same URL, and Home Screen quick actions matching the manifest shortcuts.
