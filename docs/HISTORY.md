# Project history

A condensed record of how Home Hub was built, so the context doesn't depend on one chat.
For the reasons behind each choice, see DECISIONS.md.

## Timeline

| When | Commits | What happened |
|---|---|---|
| Late Aug 2026 | 29 | Repo set up. Fitness tracker (Iron Log / Glow Log for Bhargav and Anusha) merged into one Hub with Gym and Grocery, then Schedule. |
| Sep 2026 | 376 | Most of the app suite built: To-Do, Schedule, Chores, Skin, Diet ("Nourish Duo"), Clock, Calendar, tile icons, the Hub widget board. Schedule integration (blocks linked to chores, meals, skin, tasks). Cardio logging, steps, drag-and-drop meals. |
| Oct 2026 | 68 | "IronLog Core Final" (Oct 1): banners, Insights (momentum, energy, progression), stock log for pantry. Diet AI nutrition lookup (Gemini key), food deletion checks, Bhargav's five-phase plan wired in (start Oct 26). By early November (exact dates not recorded): Budget, Pledge, Checklists, the phone home screen and the laptop look. |
| Early Nov 2026 | 56 in Nov | Training redesign (v2 layer) shipped and confirmed. |
| Nov 12 2026 | | To-Do redesign for phone and laptop; each app's colour on the Hub navigation; exam site moved out of the repo. |
| Nov 13 2026 | | Clock redesign in blue; To-Do advanced notes panel and streak pill. |
| Nov 15 2026 | | Diet redesign (cream and tomato); readability fixes; big-pot recipes; pop-ups, screen sizes, Training's save bar; Anusha's laptop text fix. |
| Nov 17 2026 | | A wrong project uploaded by mistake, then reverted. |
| Dec 13 2026 | | Training laptop fix (one exercise open); Claude given push access; this handbook written; `MIGRATION.md` removed. |

## Working sessions (condensed)

### Up to Nov 12: building the suite
Bhargav and Anusha's separate trackers became one Hub, with apps added one by one (Gym, Grocery, Schedule,
To-Do, Chores, Skin, Diet, Clock, Calendar, Budget, Pledge, Checklists), then widgets, banners, Insights,
the phone home screen and the laptop look. Personal plans (training phases, diet plan, skin programme,
semester schedule) were given as documents and built into `assets/bhargav-plan.js`, `assets/skin-plan.js`
and the apps' default data.

### Nov 12–13: the redesign programme starts
Goal: every app looks like a finished Apple-level product, with bigger readable text and real icons, and the
Hub's navigation takes on each app's colour. Rules agreed: phone first then laptop, a mockup before every
change, never lose a feature, rigorous testing, honest reporting. Training and To-Do done; Clock built in gold,
rejected, rebuilt in blue. To-Do's notes became the advanced Notes.

### Nov 15: Diet
The first Diet palette was rejected, and light cream with tomato was chosen ("see that all the text is visible").
Asked "did you test everything?", a deeper test round found 99 low-contrast items; all were fixed, and export, import,
restore, recipe save, pantry restock, history and Anusha's pages were tested. Then: some sentences were hidden in
pop-ups, sizes didn't adapt to the screen, Training's Save Workout bar floated mid-screen, and a request for
"serve together". After discussion, big-pot recipes were built instead (see DECISIONS.md). Finally Anusha's laptop
Hub was hard to read; the cause was her light palette on the dark laptop look, which was fixed.

### Nov 17: revert
A study-app project was uploaded into this repo by mistake through the GitHub website, and reverted from the terminal.

### Dec 1: status and architecture
Status review: Training, To-Do, Clock and Diet live; the live repo matched every delivered file. Architecture explained and drawn.

### Dec 13: Training bug, push access, handbook
Training on the laptop showed exercise cards stacked on top of each other (doubled numbers, three "Log this exercise"
bars). It was fixed and pushed after Bhargav installed the Claude GitHub app. Bhargav decided against migrating
Firebase, so `MIGRATION.md` was removed. He asked for everything to be documented in the repo so another Claude
account can continue: this handbook.

## Source documents (kept outside the repo)

These were shared during the sessions and are already built into the apps. They are private, so they are not in this public repo:
- Bhargav's five-phase transformation plan (training and diet phases).
- The combined diet and grocery system (weekly Costco and Trader Joe's trips, eight-week cycle), the meal and recipe structure, and the food-record field list.
- Bhargav's 12-week skin plan.
- The semester weekly schedule.
- Kalnirnay calendar extracts (auspicious timings) for the Calendar.
- The banner packs (mafia and character banners) under `assets/banners/`.
