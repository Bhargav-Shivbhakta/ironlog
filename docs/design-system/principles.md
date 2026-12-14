# Principles

The standard is U-1: a finished product at the level of an Apple app. Calm, clear and consistent, and readable
above all. Since revision 2 the target is concrete: it should feel like Apple's own built-in apps
([native-feel.md](native-feel.md)), without using any of Apple's proprietary assets. Each principle says what to do when a choice comes up.

## The ten principles

| # | Principle | In practice |
|--:|---|---|
| 1 | **Content first, chrome second** | Neutrals carry the screen. Colour is the open app's accent and status, nothing else. Bars, sheets and popovers are glass that lets content show through softly; content itself is always solid. No gradients, glows or wallpapers. |
| 2 | **One way to do each thing** | One button style per role, one card, one list row, one sheet. If a screen needs something new, the component is added to the system first (U-3), never drawn once. |
| 3 | **Readable beats pretty** | 17 px body on the phone, nothing under 13 px, every text pair at least 4.5:1. Titles wrap between words, never inside one. Nothing clipped (X-1, X-2, X-5). |
| 4 | **The open app owns the colour** | The accent of the open app tints its navigation, its main buttons and its selected states. A widget or a notice about another app uses that app's colour. |
| 5 | **The same at every size** | The four sizes change the arrangement, never the features (L-5). Components adapt to their own box (container queries, L-4), not the window. |
| 6 | **One clear action** | Each card or row has one main action, shown as the primary button. Everything else is secondary, plain or in a menu. |
| 7 | **Numbers the way people use them** | Grams per plate for a big pot (U-7), "760 kcal left" before "1,240 eaten", tabular figures so columns line up, units always shown. |
| 8 | **Two people side by side** | Shared things show both people at once, by name and avatar (U-8). Whose data is on screen is always visible. |
| 9 | **Honest and calm about money** | Today is free. A paywall appears only when the person asks for something they don't own; it never blocks what they already recorded. |
| 10 | **Gentle motion** | Movement explains where something came from (a sheet rises, a panel slides) and is short. With reduced motion, things fade instead. |

## Light, and one dark app

All apps are light. Training alone uses the dark theme (U-4, owner decision 2026-12-13). Both themes are the
same tokens with two value sets, so Training uses the same components, type and spacing, and looks like part of
the same family.

## What we leave out

- Emoji anywhere in the interface (U-5). Real icons from one set.
- Up and down stepper arrows on numbers (U-6). Type the number, or use chips such as "+250 ml".
- Hover-only actions (X-3). Hover is only ever an extra.
- Hand-written colours, sizes, radii or shadows in screens (U-2).
- Pop-ups on launch, including paywalls.
- Decorative colour that could be mistaken for status.

## How design work runs

Mockup first (P-2), phone then laptop, one app at a time. Each app's landing page is its widget at size L with its
main actions (L-9); the app-by-app landing mockups follow this system (PLAN 3.6).
