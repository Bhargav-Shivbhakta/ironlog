# To-Do on iPhone: what the web app cannot do (not built, not tested on a phone)

The web app already does: reminders with the app closed (server push, once the server has its keys), location reminders while Home Hub
is open, `/do?cmd=` for a Shortcut, add to calendar. These need the native app:

| Gap | How |
|---|---|
| Home and Lock Screen widgets (small, medium, circular) | WidgetKit kind "To-Do" beside "Today" in `swift/Widget/`: open tasks for today from the App Group cache (`TodayCache`); a tick button is an App Intent that queues `{action: 'done', taskId}` for the web app. Titles `privacySensitive()` on the Lock Screen. |
| Siri and Shortcuts | App Intents "Add a task" (one string, handed to the web app's parser) and "What is left today". |
| Share sheet | A Share Extension that writes `{title, url, text}` to the App Group; `fromShare` (engines/todo/capture.js) reads it. |
| Location reminders with the app closed | `UNLocationNotificationTrigger` from the task's `place {name, lat, lon, radius, when}` (engines/todo/places.js). At most 20 regions: keep the nearest. |
| Apple Watch | Not planned for the first release. |
