# Home Hub setup

How the Hub is hosted and configured. For how it is built, see [docs/](docs/README.md).

## Hosting

- The repo `Bhargav-Shivbhakta/ironlog` is served by **GitHub Pages** from the `main` branch.
- No build step: what's in the repo is what's served. Push to `main` and Pages redeploys in about a minute.
- The service worker (`sw.js`) makes it installable and usable offline. Every release bumps `CACHE_NAME`.

## Firebase

- Project: `iron-log-bfc55`. All settings are in one file: `assets/firebase-config.js`.
- **Sign-in:** Firebase Authentication with **Email/Password**. You sign in once on the Hub, every app uses the
  same session, and an app opened on its own sends you back to the Hub if you're not signed in.
- **Firestore rules:** exactly this one rule (Firebase console → Firestore Database → Rules):

  ```
  rules_version = '2';
  service cloud.firestore {
    match /databases/{database}/documents {
      match /users/{userId}/{document=**} {
        allow read, write: if request.auth != null && request.auth.uid == userId;
      }
    }
  }
  ```

  `{document=**}` covers every depth, so it protects every app's data under `users/{uid}/…`.
- **Free-plan limits** (per project, reset at midnight Pacific): 1 GiB stored, 50,000 reads, 20,000 writes and 20,000
  deletes per day, 1 MiB per document. The read cache (`assets/fscache.js`) keeps daily use far below this.
- Recommended: in Google Cloud Console → APIs & Services → Credentials, restrict the browser key to the site's
  domain (HTTP referrers) and to the Identity Toolkit, Firestore and Token Service APIs.

## Adding a new app

1. Build the app as one HTML page that loads `../assets/firebase-config.js` and stores its data under `users/{uid}/…`.
2. Put it in `apps/`.
3. In the Hub, assign it to Planner, Health or Home when the Hub offers it, or add it to the app lists in
   `assets/app.js` and `assets/phone-home.js` (`AP`) to give it an icon, a colour (`data-app-theme` and `--th` in
   `assets/app.css`) and a phone folder.
4. Add it to the `ASSETS` list in `sw.js` so it works offline, and bump `CACHE_NAME`.
5. Document it: regenerate `docs/system-map/` (`python3 tools/docs/build_system_map.py`) and add it to `docs/FEATURE-MAP.md`.

## Auto-discovery of new apps (on)

`assets/app.js` lists the `apps/` folder through the GitHub API (`GITHUB_REPO = "Bhargav-Shivbhakta/ironlog"`), so a new `.html`
dropped into `apps/` is offered as a tile on its own. If the lookup fails (offline, or the API rate limit), the Hub
simply shows its normal tiles.
