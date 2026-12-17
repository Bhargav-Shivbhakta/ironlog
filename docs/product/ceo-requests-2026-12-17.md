# CEO requests, 2026-12-17

Recorded from the CEO's messages. These are requirements, not ideas to weigh. Each one needs a home (widget, sheet or app screen), and any layout change gets a mockup before it is built.

## Health and device data (decided: add to plan)
- Apple Health and Watch data through an Apple Shortcuts bridge: a ready-made shortcut, added once, run daily, sending steps, sleep, weight and workouts to our server. Build a test shortcut and prove it on a real iPhone before we promise it.
- Cloud sign-in for Garmin, Fitbit, Oura, Withings, Polar and Strava, where their programmes allow it.
- A native iPhone app (widgets, live Health sync, reliable alarms) comes later. Build the core so it can be wrapped.

## App Store readiness
- List everything a legitimate App Store app needs (store rules, privacy, account deletion, health data, payments, legal), and what must be built now so the later iPhone app passes review.

## Sharing inside one app
- Sharing can be limited to one app. Examples for Training: work out with a gym buddy; a group of up to about 5 people; assign a trainer who can see and set workouts.
- Apply the same idea to every app where it makes sense, on top of the household sharing levels.

## Training
- Exercise library and equipment library, with photos or demos and how-to steps, and a way to pick and swap exercises.

## Diet
- Onboarding asks weight, goal weight and the rest needed to calculate targets.
- Make a diet from what is at home (pantry) and from what the person can afford: a budget slider such as "$50 a day".
- Plans consider what they like to eat, their cuisine and culture, and where they live (foods and prices available locally).
- AI builds and adjusts the plan.
- CEO's verdict on today's Diet: "nothing is there".

## Calendar
- The CEO has a calendar app he prefers and will send its feature list. Rate Calendar against it when it arrives.

## Every app
- For each app: what is missing, and what we do differently from the market. Be honest.

## Money and timing (CEO, 2026-12-17)
- Build everything now in the background using free or near-free options. Pay for services, and deploy publicly, only once the seed money arrives.
- Means: build and test against the Firebase emulator (free), free data first (USDA FoodData Central, Open Food Facts, free-exercise-db, free holiday data), AI behind the AI door with a stub and rule-based fallbacks, health through the Apple Shortcut and free cloud sign-ins.
- Paid items wait for seed money: health aggregator, paid food and price data, bank link, expert reviews, own exercise art and sounds, Apple developer account, Firebase Blaze for production, live AI.
- Each paid item gets a quote and a switch in the code, so turning it on later is configuration, not a rebuild.
- The personal app for the two owners keeps running on the current setup until the switch-over.
- Target stays 10 for every app.

## Security and how we earn (CEO, 2026-12-17)
- Home Hub must be as secure as any app in the world.
- We earn from subscriptions only: no ads, and no selling or sharing of anyone's data.
- A downloaded or modified copy (for example an Android APK from outside the store) must not unlock paid features. Paid features work only for a paid subscription bought through a proper channel (web checkout, App Store, Google Play), checked on our server every time.
- A copy that is not genuine falls back to the free apps and shows how to get the real one. It never harms the device or the person's data.

## AI pricing (CEO, 2026-12-17)
- AI stays included in each bundle's fixed price, with the monthly cap. No refunds, discounts or rollover for unused AI ("no concessions").
- Reason: AI costs about $0.13 a typical user a month (under $1 at the cap); refunds would cost more in fees than they return, and the app stores can't vary the price per person.

## Security choices (CEO, 2026-12-17: "choose the options with the most security")
- Locked notes and skin photos: end-to-end encrypted by default, with a recovery key the person saves at setup. We can never read them.
- Rooted or failed-integrity Android phones: paid features only in the web app there; the Android app gives the free tier and says why.
- Sign-in: passkeys first, plus Sign in with Apple; email and password stays as a fallback with two-factor. RULES.md K-8 to be amended.
- Bundles: as in docs/security/ENTITLEMENTS.md section 2.

## Privacy clean-up (CEO, 2026-12-17: "yes please")
- Move every remaining personal value out of the public repo into private Firestore data.
- Then erase the old personal data from the repo history (one approved history rewrite and force push, as an exception to the no-force-push rule).

## Features that make no sense (CEO, 2026-12-17)
- "Never lose a feature" still holds, but if a feature makes no sense, explain it and ask the CEO; he may remove it (RULES P-1 updated).

## Diet: protein rule and compliance (CEO, 2026-12-17)
- The person chooses their protein rule in setup (for example 1.6 g/kg standard, 1.8–2.2 g/kg for muscle gain), with a clear warning on each choice.
- The app must comply with every applicable rule, regulation and required warning for health, diet and fitness apps in each launch country, and show those warnings where they apply.

## Faster weight loss (CEO, 2026-12-17)
- People may choose a pace faster than the recommended 0.8 kg a week. When they do, a clear warning shows on every setup step after the choice and on every day the faster pace is active (Today and Diet), with a one-tap way back to the safe pace.
- Still never allowed, whatever is chosen (team recommendation, to confirm with the dietitian and compliance review): calories below the safe floor, an underweight goal, or a pace above an upper hard limit (about 1% of body weight a week). Eating-disorder help shows where relevant.

## Pace, eligibility, age (CEO, 2026-12-17)
- Pace scales with body weight: recommended up to 0.75% of body weight a week; a faster zone up to 1% a week, with warnings on every following setup step and every day in the app.
- The faster zone is offered only at BMI 25 or more and with no health flags (pregnant, under 18, eating-disorder history, medical condition flagged).
- Minimum age for Home Hub: 18.
- The daily faster-pace warning shows inside the app only (Today and Diet); lock-screen notifications stay generic.

## Allergies (CEO, 2026-12-17: "a very big issue nowadays")
- Cover every allergen that labels must declare (US 9: milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soy, sesame; EU/UK 14 adds celery, mustard, lupin, molluscs, sulphites, cereals with gluten), plus specific animal allergies (red meat from mammals / alpha-gal, poultry, specific fish), and specific tree nuts.
- Each item has a strength: allergy (never planned, includes "may contain"), intolerance (avoided, small amounts flagged), dislike (avoided when possible).
- Applies everywhere food appears: foods, recipes, meal plans, AI suggestions, photo logging, Grocery lists. The app never claims a food is allergen-free and always says to check the label.
- Food data must carry allergen and "may contain" tags; where a source has none, the food is shown as "allergens unknown" and never planned for someone with an allergy.
- The allergy step in setup is required (cannot be skipped); "None" is a valid one-tap answer. (CEO, 2026-12-17)
- The allergen check runs before food is logged or planned, every time: barcode (label allergens and "may contain"), food search (allergen tags), restaurant/hotel/takeaway dishes ("Allergens unknown. Ask the staff before you eat." plus likely-ingredient hints), AI plate photos ("We can't see allergens in a photo"), recipes, meal plans, Grocery lists, and Cook together (every household member's allergies count). A match shows a clear red warning before logging with "Log anyway" and "Find something else". Unknown is never treated as safe. The source of the allergen data is always shown. "We are the people who keep them safe." (CEO)

## iPhone notifications and Dynamic Island (CEO, 2026-12-17)
- Banner notifications on iPhone: web push for the home-screen web app; time-sensitive notifications in the native app (alarms, allergen warnings).
- Native iPhone app: Live Activities on the lock screen and Dynamic Island for the kitchen timer, the gym rest timer (with the next set), focus sessions, and a live workout; timers keep running after the app is swiped away. Alarms that ring on silent via AlarmKit (iOS 26+, confirm in Apple docs).
- Web app: timers end on time through a server push, but no live countdown in the background (iPhone limit); say so plainly in the app.
