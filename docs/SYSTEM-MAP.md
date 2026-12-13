# System map

This page is the overview. **The full detail is generated from the code in [system-map/](system-map/README.md)**:
one page per app with every screen, control, function, data store, link, message and browser key, plus
the [integration matrix](system-map/integration-matrix.md) of every link between apps.

## 1. The whole system

```mermaid
flowchart TB
  subgraph Delivery
    GH[GitHub repo ironlog<br/>main branch] --> PAGES[GitHub Pages]
    PAGES --> SW[Service worker sw.js<br/>offline cache]
    SW --> DEV[Phone and laptop<br/>installed PWA]
  end

  DEV --> HUB

  subgraph HUB[Hub shell: index.html]
    APPJS[assets/app.js<br/>profiles, themes, sync, widgets]
    PHONE[phone-home.js/css<br/>≤ 700px home screen]
    LAP[laptop-look.js/css<br/>≥ 701px dark glass]
  end

  HUB -->|opens in a frame| APPS
  HUB --> WIDGETS

  subgraph APPS[Apps]
    ORIG[Original app pages<br/>gym/index.html, apps/*.html]
    V2[v2 layers<br/>*-v2.css / *-v2.js]
    V2 -. restyles and extends .-> ORIG
  end

  subgraph SHARED[Shared code: assets/]
    CORES[Cores<br/>diet, todo, calendar, skin, notes]
    WIDGETS[Widgets<br/>Today board + phone home]
    PLANS[Plans<br/>bhargav-plan, skin-plan]
  end

  WIDGETS --> CORES
  ORIG --> CORES
  ORIG --> PLANS
  APPS --> FB
  WIDGETS --> FB
  APPJS --> FB

  FB[(Firebase iron-log-bfc55<br/>Auth + Firestore<br/>users/uid/...)]
```

## 2. Navigation map

```mermaid
flowchart LR
  HUB[Hub] --> TODAY[Today<br/>banner + widget board<br/>phone: home screen]
  HUB --> PLANNER[Planner]
  HUB --> HEALTH[Health]
  HUB --> HOME[Home]
  HUB --> INS[Insights<br/>week score per app]
  HUB --> SET[Settings<br/>theme, look, banners,<br/>phone home, widgets]

  PLANNER --> SCHED[Schedule]
  PLANNER --> TODO[To-Do]
  PLANNER --> CAL[Calendar]
  PLANNER --> PLEDGE[Pledge]
  HEALTH --> GYM[Training]
  HEALTH --> DIET[Diet]
  HEALTH --> SKIN[Skin]
  HOME --> CHORES[Chores]
  HOME --> GROC[Grocery]
  HOME --> BUD[Budget]
  HUB --> TOOLS[Tools]
  TOOLS --> CLOCK[Clock]
  TOOLS --> SET
```

Phone folders use the same groups: Planner, Health, Home, Insights, Tools. The default dock is
Schedule, To-Do, Calendar, Settings.

`apps/checklist.html` (Checklists) is not linked from the Hub any more: the Notes & lists widget
replaced it, and old Checklist widgets are converted to Notes automatically. The page still works if opened directly.

## 3. App pages and what they load

| Page | Size | Shared scripts it loads | v2 layer |
|---|---|---|---|
| `index.html` (Hub) | 40 KB + `app.js` 460 KB | firebase-config, fscache, motion, banners, all cores, all widgets, phone-home, laptop-look, voice, plans | n/a |
| `gym/index.html` Training | 366 KB | firebase-config, theme, motion, waterpantry, fscache, bhargav-plan, Chart.js | `gym-v2.css/js` |
| `apps/diet.html` Diet | 235 KB | firebase-config, theme, fscache, bhargav-plan, motion, Chart.js, `diet-habits.js`, `ink.js` | `diet-v2.css/js` |
| `apps/todo.html` To-Do | 196 KB | firebase-config, theme, motion | `todo-v2.css/js` |
| `apps/clock.html` Clock | 155 KB | firebase-config, theme, motion, lucide, `ink.js` | `clock-v2.css/js` |
| `apps/schedule.html` Schedule | 204 KB | firebase-config, theme, motion, schedcats | not yet |
| `apps/calendar.html` Calendar | 127 KB | firebase-config, theme, motion, schedcats | not yet |
| `apps/chores.html` Chores | 139 KB | firebase-config, theme, motion | not yet |
| `apps/grocery.html` Grocery | 83 KB | firebase-config, theme, motion | not yet |
| `apps/budget.html` Budget | 177 KB | firebase-config, theme, motion, lucide | not yet |
| `apps/skin.html` Skin | 128 KB | firebase-config, theme, motion | not yet |
| `apps/pledge.html` Pledge | 54 KB | firebase-config, bhargav-plan | not yet |
| `apps/checklist.html` Checklists | 37 KB | firebase-config, theme | not yet |

All pages load the Firebase compat SDK 10.12.2 from gstatic.

## 4. Inside the Hub shell

```mermaid
flowchart TB
  IDX[index.html] --> LL[laptop-look.js<br/>sets .lap-look on wide screens]
  IDX --> APPJS[app.js]
  APPJS --> AUTH[Sign-in + profile pick]
  APPJS --> THEME[applyTheme<br/>mode, palette, accent, wallpaper,<br/>per-app colour]
  APPJS --> BOARD[Widget board<br/>WIDGET_TYPES]
  APPJS --> FRAME[App frame<br/>#app=path in the URL]
  APPJS --> INSIGHTS[Insights<br/>WS_MODS week score]
  IDX --> PH[phone-home.js<br/>pages, folders, dock,<br/>widget sizes xs/s/m/l]
  BOARD --> EXTRA[todo-, calendar-, budget-,<br/>grocery-, pledge-widget.js]
```
