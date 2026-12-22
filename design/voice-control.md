# Jarvis: one voice for the whole app

Screens: `design/nav-mockup-v2.html` (L6, L7, P4). Status: proposal, waiting for the CEO's OK.

## One action registry

Every app registers its actions once, in `core/actions/` (one file per app):
`{id, app, title, params, risk, run(params), undo(result), phrases}`. Example: `grocery.add {item, qty}`, `calendar.move {event, when}`, `todo.done {task}`.

The registry is the only way to change data, whatever the input is:

| Surface | How it calls the registry |
|---|---|
| A tap on any button, in any app or widget | Calls the action directly (the button is wired to the action id) |
| Search / Ctrl K (also the way to add anything) | Typed text matches action titles and phrases: "milk" shows *Add milk to Grocery* as the Top Hit, then "More ways to add" (Diet, To-Do). There is no separate New… menu; each app keeps its own add button inside the app |
| Jarvis (voice) | Speech becomes text, and the text is parsed the same way as typing in Search |

So every tap action is also a typed and a spoken command, and there is nothing extra to build per app. A check in `tools/test/` fails when a button is not linked to a registry action, so parity is tested rather than hoped for.

## From words to actions

1. **Wake:** "Hey Jarvis", or the mic in Search.
2. **Transcribe:** live words appear as the person speaks (L6).
3. **Parse:** the same parser as Search. A local grammar runs first (app names, verbs, dates, amounts, people). Only when it fails does the text, never the audio, go to the AI (bring-your-own key or our plan, per DECISIONS 2026-12-16).
4. **Plan:** one sentence can become several steps ("move the dentist to Friday at 3 and tell Sam" is two steps). If anything is unclear, Jarvis asks one short question with tappable choices ("Which dentist: Wed 23 or Jan 12?").
5. **Run, then show a result card** that says what changed, with **Undo** (L7).

## Risk and confirmation

- **Safe** (add, tick, log, move your own item, start a timer): runs at once. The result card has Undo.
- **Ask first** (delete; changing more than 3 items; money such as an expense over $100, Settle up or a budget change; anything that tells or changes things for the other person, except a household message you asked for; shared settings): the card asks with a plain button ("Delete 12 tasks", L7C), and the person taps it or says "yes".
- **Never by voice:** sign out, deleting the account, sharing data outside the household, payments that leave the app.

## Undo

Every action returns its own undo. A multi-step command is undone as a whole ("Undo both"). Undo is on the result card and in the toast (7 s, per the kit), saying "Jarvis, undo" also works, and the last 20 actions are kept in Settings > Jarvis > History.

## Privacy

- The wake word is detected on the device only. Nothing leaves the device until the wake word is heard or the mic is tapped.
- While Jarvis listens, the edge glow is always on screen. Audio is never stored.
- Speech to text: on the device where the browser allows it. Chrome's built-in speech recognition may send audio to Google; we say so in Settings, and we offer an on-device model (Whisper in WebGPU/WASM, about 40–75 MB, downloaded once) as the private option.
- Only the transcript goes to the AI, and only when the local parser can't handle it.

## What the web can do now, and what needs a native iPhone app

| | Web (PWA) now | Native iPhone (Swift wrapper) |
|---|---|---|
| Push to talk (mic button, Ctrl K then speak) | Yes, on phone and laptop | Yes |
| "Hey Jarvis" wake word | Only while the app is open and visible (keyword model in the page, e.g. openWakeWord's "hey jarvis" with ONNX Runtime Web). No listening in the background | Background listening isn't allowed for third-party apps either; use Siri instead |
| Siri | A user Shortcut named "Jarvis" (Dictate text, then Open URL `…/?do=<text>`) makes "Hey Siri, Jarvis" work today | App Intents and App Shortcuts: "Hey Siri, add milk in Home Hub", with no app opening; Apple Intelligence can call the same intents |
| Action button, Lock Screen, Control Center | Through the same Shortcut | Native controls and widgets that run registry actions |

**Recommendation:** build the registry and push to talk first (web, all apps). Then add the in-page wake word and the Siri Shortcut. Native App Intents come later, because each registry action maps one to one to an App Intent.
