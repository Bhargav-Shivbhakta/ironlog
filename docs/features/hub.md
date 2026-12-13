# Hub feature list
The Hub shell: sign-in, navigation, Today, category pages, Insights, Settings, Links rules, voice, alarms, phone home screen. IDs are HUB-nnn. Widgets are in widgets.md; cross-app links in integrations.md. Built from assets/app.js, phone-home.js, banners.js, voice.js and the system map; some rows (voice command set, Insights modules, Links rule names) are summarised and need a code pass by the verifier.

## Sign-in and profile

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-001 | Sign in with email and password | Sign-in | Email; Password; "Sign in" | Firebase auth (index.html, app.js) | Firebase Auth | - | Phone and laptop |
| HUB-002 | Create an account | Sign-in | Create account | Firebase auth | Firebase Auth | - | Phone and laptop |
| HUB-003 | Choose who is here (Bhargav or Anusha) | "Who's here?" | Profile buttons | hub-active-profile | hub-active-profile | - | Phone and laptop |
| HUB-004 | Switch profile without signing out | Sidebar / app frame | Switch profile | profile switch | hub-active-profile | All apps | Phone and laptop |
| HUB-005 | Sign out | Sidebar | Sign out | signOut | - | - | Phone and laptop |
| HUB-006 | Profile button on phone header | Header | Profile button | mobile profile | - | - | Phone |
| HUB-007 | Each profile keeps its own layout and appearance | - | - | hub-profiles/{P}/data/appearance | hub-profiles/{P} | - | Phone and laptop |

## Laptop window chrome, sidebar and shortcuts

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-008 | Collapse or expand the sidebar by clicking the logo or brand | Title bar / sidebar | Logo / brand | sidebar toggle | hub-sidebar-collapsed | - | Laptop |
| HUB-009 | Double-click brand to refresh | Sidebar | Brand double-click | reload | - | - | Laptop |
| HUB-010 | Search everything (Ctrl K) | Title bar | Search; Ctrl K | global search | - | All apps | Laptop |
| HUB-011 | Add task from anywhere (Ctrl Shift N) | Title bar | Add task; Ctrl Shift N | quick add modal | todo stores | To-Do | Laptop |
| HUB-012 | Full screen | Title bar | Full screen | requestFullscreen | - | - | Laptop |
| HUB-013 | Close window | Title bar | Close | window close | - | - | Laptop |
| HUB-014 | Live clock in sidebar, links to Clock | Sidebar | Clock link | sidebar clock | - | Clock | Laptop |
| HUB-015 | Sidebar navigation: Today, Planner, Health, Home, Insights, Settings, Clock | Sidebar | Nav items | route() | - | All apps | Laptop; phone uses bottom bar or phone home |
| HUB-016 | Nav takes the colour of the open app | Sidebar | - | per-app colour | - | All apps | Phone and laptop |

## Weather

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-017 | Show weather with open-meteo forecast | Sidebar / Today | Weather card | weather fetch | hub appearance | - | Phone and laptop |
| HUB-018 | Turn weather on or off | Sidebar | Weather toggle | weather prefs | hub appearance | - | Phone and laptop |
| HUB-019 | Set default location | Weather | Default location | weather prefs | hub appearance | - | Phone and laptop |
| HUB-020 | Add a second city | Weather | Add a second city | weather prefs | hub appearance | - | Phone and laptop |
| HUB-021 | Change location | Weather | Change location | weather prefs | hub appearance | - | Phone and laptop |
| HUB-022 | Use my location (GPS) | Weather | Use my location | geolocation | - | - | Phone and laptop |
| HUB-023 | Search a city (geocoding) | Weather | Search field | geocoding-api.open-meteo.com | - | - | Phone and laptop |
| HUB-024 | Remove this city; Cancel | Weather | Remove this city; Cancel | weather prefs | hub appearance | - | Phone and laptop |

## App frame (apps opened inside the Hub)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-025 | Open an app inside the Hub in an iframe | App frame | App tile | openApp | - | All apps | Phone and laptop |
| HUB-026 | Back to Hub | App frame | Back to Hub | hub-back message | - | All apps | Phone and laptop |
| HUB-027 | Apps can handle Back themselves first | App frame | - | hub-back-handled message | - | All apps | Phone and laptop |
| HUB-028 | Hub asks an app to save before leaving | App frame | - | hub-flush message | - | All apps | Phone and laptop |
| HUB-029 | Refresh the open app | App frame | Refresh | iframe reload | - | All apps | Phone and laptop |
| HUB-030 | Profile switch inside the frame | App frame | Profile | switch | - | All apps | Phone and laptop |
| HUB-031 | Phone three-button bar: Back, Home, Apps | Phone bar | Back; Home; Apps | phone-home.js | - | - | Phone |
| HUB-032 | Hidden apps (Clock, Checklists) not in category grids but reachable | Planner page | - | HIDDEN_APPS | - | Clock, Checklists | Phone and laptop |

## Today page

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-033 | Today banner with greeting, date, summary, live dot, mood | Today | Banner | today-banner | hub appearance | - | Phone and laptop |
| HUB-034 | Replay banner animation | Today | Replay button | banner anim | - | - | Phone and laptop |
| HUB-035 | Stat strip of today's progress across apps | Today | Stat strip | today stats | per-app stores | All apps | Phone and laptop |
| HUB-036 | Widget board on Today | Today | Board | see widgets.md | apps/hub | - | Laptop; phone has its own home |
| HUB-037 | Add widget, Done, Undo, Redo | Today | Add widget; Done; Undo; Redo | see widgets.md | apps/hub | - | Laptop |
| HUB-038 | Today list with bill pay and unpay | Today | Bill rows | linkPayBill, linkUnpayBill | budget | Budget | Phone and laptop |

## Planner, Health and Home pages

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-039 | Category grids of app tiles | Planner / Health / Home | Tiles | categoryFor | apps list | All apps | Phone and laptop |
| HUB-040 | Rearrange tiles | Category pages | Rearrange | tile edit | apps/hub | - | Phone and laptop |
| HUB-041 | Edit categories and order | Category pages | Edit | categories | apps/hub | - | Phone and laptop |
| HUB-042 | Uncategorised banner for new apps | Category pages | Banner | categoryFor | apps/hub | - | Phone and laptop |
| HUB-043 | Hide an app tile | Category pages | Hide | HIDDEN_APPS | apps/hub | - | Phone and laptop |
| HUB-044 | Per-app custom icon (pick or upload) | Settings > App icons | Pick; Upload | app icons | apps/hub | - | Phone and laptop |

## Insights page (the workshop)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-045 | Workshop stage and mission summary | Insights | ws-stage; ws-mission | insBuildMods | computed | All apps | Phone and laptop |
| HUB-046 | Inspect an app's numbers | Insights | Inspect | inspect | computed | All apps | Phone and laptop |
| HUB-047 | Two-column modules, per-app on or off | Insights | On/off switches | insSavePrefs | hub prefs | All apps | Phone and laptop |
| HUB-048 | Radar and alerts | Insights | Radar; Alerts | renderWsRadar, renderWsAlerts | computed | All apps | Phone and laptop |
| HUB-049 | Weekly scores | Insights | ws-weeks | ws weeks | computed | All apps | Phone and laptop |
| HUB-050 | Refresh | Insights | Refresh | insights refresh | - | - | Phone and laptop |

## Settings: appearance

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-051 | Window look: New look or Classic (per device) | Settings | New look; Classic | hub-lap-look | hub-lap-look | - | Laptop |
| HUB-052 | Theme mode (light, night, auto) | Settings > Theme | Mode | setThemeMode | hub appearance | All apps | Phone and laptop |
| HUB-053 | Theme gallery of palettes with light and night versions | Settings > Theme | Theme gallery | theme.js | hub appearance | All apps | Phone and laptop |
| HUB-054 | Glass colours: Glow top left, Glow bottom right, Background base, Highlight | Settings > Theme | Colour pickers | theme.js | hub appearance | - | Phone and laptop |
| HUB-055 | Glass opacity and Frost blur sliders | Settings > Theme | Sliders | theme.js | hub appearance | - | Phone and laptop |
| HUB-056 | Reset glass colours | Settings > Theme | Reset glass colours | theme.js | - | - | Phone and laptop |
| HUB-057 | Profile colours (one base colour per person, matched pairs) | Settings | Colour pickers | profile colours | hub appearance | - | Phone and laptop |
| HUB-058 | Wallpaper upload or presets; Reset to defaults | Settings | Upload; presets; Reset | wallpaper | hub appearance | - | Phone and laptop |
| HUB-059 | Banner sets: All, Originals, Characters; pool select-all | Settings > Banner | Tabs; select all | banners.js | hub appearance | - | Phone and laptop |
| HUB-060 | Banner rotation: Off, Every time I open, Once a day, Every few minutes (minutes field); Shuffle now | Settings > Banner | Rotate automatically; minutes; Shuffle now | banners.js | hub appearance | - | Phone and laptop |
| HUB-061 | Motion and animations | - | - | motion.js | - | - | Phone and laptop |

## Settings: Links (automatic ticking)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-062 | Master 'Automatic links' switch | Settings > Links | Switch | linkRun, linkRule | hub links prefs | Schedule, all apps | Phone and laptop |
| HUB-063 | Rules that tick Schedule blocks from other apps (workout done, focus minutes, budget, bill paid, chores, diet, skin and others) | Settings > Links | Per-rule switches | linkGymDone, linkFocusMin, linkBudget, linkPayBill, linkAllTasks | schedule-profiles/{P} | Training, Clock, Budget, To-Do, Chores, Diet, Skin | Phone and laptop |
| HUB-064 | 'Needs you now' list | Settings > Links | List | links engine | - | - | Phone and laptop |
| HUB-065 | 'Reminders coming up' with Check now | Settings > Links | Check now | links engine | - | - | Phone and laptop |
| HUB-066 | Recent activity log | Settings > Links | Recent activity | tickLog | hub-profiles/{P}/data/tickLog | - | Phone and laptop |

## Settings: install, schedule, voice, phone

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-067 | Install Home Hub as an app (PWA) | Settings | Install app | beforeinstallprompt, sw.js | - | - | Phone and laptop |
| HUB-068 | Offline support through the service worker | - | - | sw.js CACHE_NAME | - | - | Phone and laptop |
| HUB-069 | Schedule widget auto-scroll toggle | Settings | Toggle | hub appearance | hub appearance | Schedule | Laptop |
| HUB-070 | Voice control: 'Hey Jarvis' wake word toggle | Settings > Voice | Hey Jarvis toggle | voice.js | hub prefs | - | Phone and laptop |
| HUB-071 | Free-form voice (Gemini) toggle | Settings > Voice | Free-form toggle | voice.js, voiceAiGetKey | hub prefs; key saved in Diet | Diet | Uses generativelanguage.googleapis.com |
| HUB-072 | Mic button and example phrases | Settings > Voice | Mic; examples | voice.js | - | - | Phone and laptop |
| HUB-073 | Voice add task, tick, log and open commands | Jarvis | Voice | voiceAddTask, voiceClLoad | todo, checklist | To-Do, Checklists, others | Phone and laptop |
| HUB-074 | Floating Jarvis button | Anywhere | Jarvis button | voice.js | - | - | Phone and laptop |
| HUB-075 | Phone home settings: icon style, tint, wallpaper, dim, blur, names, parallax | Settings | Phone home screen card | phone-home.js | hub-phone-home-prefs | - | Phone |

## Quick add task

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-076 | Quick add task modal | Modal | Task; Due date; Time; Priority (Normal/Important/Urgent); Visibility (Only me/Shared); Cancel; Add task | quick add | todo-profiles/{P}, todo-shared | To-Do | Phone and laptop |

## Alarms and water system

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-077 | Ring Clock alarms from the Hub with Dismiss | Anywhere | Dismiss | startHubAlarmWatch | clock-profiles/{P}; hub-alarms-fired | Clock | Phone and laptop |
| HUB-078 | One-time alarms are turned off after firing | - | - | alarm watcher | clock-profiles/{P} | Clock | Phone and laptop |
| HUB-079 | Water tracking: log sips, plan, streak, reminders, notifications | Hub | - | ensureWater, waterCommit, waterAddSip | hub-profiles/{P}/data/water | Training, Pledge | Phone and laptop |
| HUB-080 | Water reconciles with Training and pushes to it | - | - | reconcileWater, pushWaterToGym | water; profiles/{P} | Training | Phone and laptop |
| HUB-081 | Pantry water forecast and shared tick log helper | - | - | waterpantry.js, ticklog.js | tickLog | Pledge | Phone and laptop |

## Phone home screen (assets/phone-home.js)

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-082 | iPhone-style pages of app icons and widgets | Phone home | Pages | phone-home.js | hub-phone-home-prefs | - | Phone |
| HUB-083 | Page operations: add, delete, reorder pages | Phone home | Page menu | pageOp, openPages | prefs | - | Phone |
| HUB-084 | Folders: combine, open, dissolve if small | Phone home | Drag icon onto icon | openFolder, combine, dissolveIfSmall | prefs | - | Phone |
| HUB-085 | Five categories: Planner, Health, Home, Insights, Tools | Phone home | - | AP, syncApps | - | All apps | Phone |
| HUB-086 | Dock of up to four apps; dock picker | Phone home | Dock | openDockPicker, DOCK0 | prefs | - | Phone |
| HUB-087 | App Library list and search | Phone home | App Library | drawLib | - | All apps | Phone |
| HUB-088 | Search | Phone home | Search | openSearch, searchData | - | All apps | Phone |
| HUB-089 | App switcher | Phone home | Swipe / Apps | openSwitcher | - | All apps | Phone |
| HUB-090 | Today panel | Phone home | Swipe right | openToday, drawToday | prefs | To-Do | Phone |
| HUB-091 | Long-press context menus | Phone home | Press and hold | showMenu | - | - | Phone |
| HUB-092 | Edit mode: move, resize (cycle size), remove, add | Phone home | Edit; + | setEdit, startMove, cycle | prefs | - | Phone |
| HUB-093 | Wallpaper presets and photos (up to six); gallery | Phone home | Wallpaper | openWall, addWall, wallCompress, openGallery | hub-phone-home-walls, hub-phone-home-photo | - | Phone |
| HUB-094 | Parallax, Vivid icons, icon tint, names on or off | Phone home | Settings | prefs | hub-phone-home-prefs | - | Phone |
| HUB-095 | Badges for To-Do and Chores | Phone home | Badge | badge calc | - | To-Do, Chores | Phone |
| HUB-096 | Splash screen on open | Phone home | - | splash | - | - | Phone |
| HUB-097 | Turn the phone home screen on or off | Settings | Toggle | hub-phone-home-on | hub-phone-home-on | - | Phone |
| HUB-098 | Persist and hydrate per profile | - | - | persist, hydrate | hub-profiles/{P} | - | Phone and laptop |

## Data, sync and outside services

| ID | Feature | Screen / tab | Controls | Code | Data | Links to other apps | Phone/laptop notes |
|---|---|---|---|---|---|---|---|
| HUB-099 | Local cache of Firestore reads | - | - | fscache.js | - | - | Phone and laptop |
| HUB-100 | Schedule categories shared helper | - | - | schedcats.js | schedule-profiles/{P} | Schedule | Phone and laptop |
| HUB-101 | Browser storage keys: hub-active-profile, hub-alarms-fired, hub-appearance, hub-cal-view, hub-cal-who, hub-lap-look, hub-lap-more, hub-sidebar-collapsed, hub-phone-home-* | - | - | localStorage | browser | - | Phone and laptop |
| HUB-102 | Outside services: api.github.com, api.open-meteo.com, geocoding-api.open-meteo.com, generativelanguage.googleapis.com | - | - | fetch | - | - | Phone and laptop |
| HUB-103 | Plan helper for the training plan | - | - | bhargav-plan.js | - | Training | Phone and laptop |
