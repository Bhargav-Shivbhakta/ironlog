# Writing style

The words are part of the design. Calm, plain and short, for people all over the world, many reading English as a
second language. All text lives in locale files (architecture page 11.4), never in code.

## Voice

- Plain words, short sentences, active voice. "Lunch logged", not "Your lunch has been successfully logged".
- Friendly, never cute or pushy. No exclamation marks, no guilt ("You missed your goal!"), no slang or idioms.
- Speak to the person as "you"; the app doesn't say "I" or "we" except in legal text.
- Health and nutrition numbers are estimates and say so where they come from a label photo, AI or a database
  (G-5). No medical advice.

## Capitalisation and punctuation

- **Sentence case everywhere**: titles, buttons, tabs, labels ("Cook together", "Goals and settings"). Never all
  caps, including section labels.
- No full stop on titles, buttons, labels or single-line toasts. Full stops in sentences and help text.
- Use "and" in labels rather than "&". Use the middle dot `·` to join facts ("560 kcal · 34 g protein").
- Ellipsis `…` only for "in progress" ("Saving…") and for text that continues on tap.

## Buttons and actions

- A verb, or a verb and object: "Save", "Add a recipe", "Ate as planned", "Get Grocery".
- Name the action, not "OK" or "Yes": a delete dialog says "Delete", not "Confirm".
- The cancel action is always "Cancel".

## Titles

- App bar titles are one or two words and fit on one line at 390 px ("To-Do", "Today", "Cook together").
- Screen titles name the place, not the action ("Recipes", not "Manage your recipes").

## Numbers, dates and units

- Through the Locale engine: separators, decimal marks, units (kg or lb, ml or fl oz), 12 or 24-hour time, first
  day of the week. Examples here are in US English.
- The number people care about first: "760 kcal left", then "1,240 of 2,000 kcal".
- Units always shown, with a space: "150 g", "2.5 L", "7:30 pm". Big-pot food in grams per plate (U-7).
- Dates in words where there is room ("Monday 14 December"); relative words for the near past ("2 minutes ago").

## Messages

| Kind | Pattern | Example |
|---|---|---|
| Success toast | what happened (+ Undo) | "Lunch logged · 620 kcal" · Undo |
| Error toast | what went wrong, what to do (+ Retry) | "Not saved. You're offline." · Retry |
| Field error | how to fix it | "Enter a number between 800 and 6,000." |
| Empty state | what's missing + why it helps | "No recipes yet" · "Save a recipe once and log it in one tap next time." |
| Confirmation | a question + what will happen | "Delete this recipe?" · "It is used by 2 planned meals…" |
| Paywall | what it does, the price, one action | "Plan the month together and see where the money goes." |

Never blame the person, never show raw error codes; log them for us instead.

## People

- "Me" for the signed-in person in switches; elsewhere the partner's display name ("Sam's diary").
- Share levels in words: "Not shared", "Can view", "Can view and edit".
- No assumptions about names (one display-name field) or gender.
- Sample content in mockups and docs is made up; no real names, weights, health or money details (P-9).
