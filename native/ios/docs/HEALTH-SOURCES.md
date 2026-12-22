# What reaches Apple Health, and what Home Hub reads

Home Hub reads **only** Apple Health (HealthKit). Garmin, Oura and the rest reach us because **their own phone apps write into Apple Health**. Home Hub never talks to those companies.

## Types we read (read only, never write)

Steps, Sleep Analysis, Body Mass (weight), Body Fat Percentage, Resting Heart Rate, Workouts (type, duration, active energy, distance), plus Active Energy and Distance (only to fill the workout).

## Garmin Connect to Apple Health

**Verification status: partly verified.** Garmin's own support article exists, titled "What Garmin Connect Information Can Be Shared With Apple Health?" (`support.garmin.com/en-US/?faq=lK5FPB9iPF5PXFkIpFlFPA`), but its body is loaded by script and my fetch tool only got the title and menus, so **I could not read the list from Garmin's own page.** The list below comes from a secondary source (the5krunner, June 2025: https://the5krunner.com/2025/06/20/garmin-to-add-health-connect-support-to-apple/) and a second one on sleep stages (Notebookcheck: Garmin Connect v4.71 and later also writes sleep stages). **CEO check, 1 minute:** iPhone Health > Sharing > Apps > Garmin Connect shows the exact list Garmin has permission to write on your phone.

Per that secondary source, Garmin Connect writes: Active Energy, Resting Energy, Body Fat Percentage, Body Mass Index, Blood Pressure, Flights Climbed, Steps, Walking + Running Distance, Heart Rate, Sleep Analysis, Water, Weight, Workouts.
Limits noted there: one way (Garmin to Health; it does not read Health back), heart rate for timed activities is only high and low values (all-day heart rate does sync), the GPS track of a workout is not written.

| Our need | Arrives from Garmin? |
|---|---|
| Steps | Yes (Steps) |
| Sleep | Yes (Sleep Analysis; stages from Garmin Connect 4.71) |
| Body weight | Yes (Weight; from a Garmin scale or typed in Connect) |
| Body fat | Yes (Body Fat Percentage; only if a smart scale or a manual entry provides it) |
| Resting heart rate | **Not listed.** Treat as no. Apple Watch computes it; a Garmin-only user will have no resting HR. (Fallback, not built: lowest daily heart rate.) |
| Workouts (type, duration, energy) | Yes (Workouts); no GPS |

## Oura, Withings, others

Not verified from their own pages in this pass. They also write to Apple Health (Oura: sleep, readiness inputs, workouts, steps, heart rate; Withings: weight, body fat, steps, sleep), but check each in Health > Sharing > Apps and add the real list here before relying on it.

## Duplicates

If Apple Watch and Garmin both record the same night or walk, Health keeps both. Sleep: we merge by time so it is counted once. Steps: HealthKit's statistics already pick one source per time slice. Workouts: two apps recording the same session gives two workouts (different UUIDs); not de-duplicated by overlap in v1. Keep one device as the recorder, or accept two entries.

## Diet and wearables: notes, nothing built (LAUNCH A15, 2026-12-22)

A web page cannot read Apple Health or talk to a watch, so all of this belongs to the iPhone shell.

| Direction | What | Apple Health types | Notes |
|---|---|---|---|
| Write | Each eaten meal | `dietaryEnergyConsumed`, `dietaryProtein`, `dietaryCarbohydrates`, `dietaryFatTotal`, `dietaryFiber`, saved together as one `HKCorrelation` of type food | Tag with the diary entry id so an edit or Undo replaces or removes the same sample. A nutrient a food does not list is left out, never written as 0 |
| Write | Vitamins and minerals | `dietaryVitaminA`, `dietaryCalcium`, `dietaryIron` and the rest of the list in `engines/diet/micros.js` | Same rule: only listed values |
| Read | Weight, active energy | `bodyMass`, `activeEnergyBurned` | For the weekly check; check `bridge/health-core.js` for what is already mapped before adding |
| Both | Fasting, medicines | none planned | Stay in the app's owner-only `goals/prefs` |

Garmin: there is no direct Garmin link. Garmin Connect writes to Apple Health (table above), so weight and active energy arrive that way. A direct Garmin Health API needs a business agreement with Garmin and a server; not planned. A watch app (quick log, fasting timer on the wrist) would be a separate watchOS target.
