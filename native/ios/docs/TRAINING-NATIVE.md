# Training: what only the native app can do

Written 2026-12-22 by the Training builder. Nothing here is built yet. The web app already has the data and the contracts these need.

| Feature | Plan item | What to build | Web side that exists |
|---|---|---|---|
| Apple Watch app: log a set, rest timer, heart rate | training-ten #26 | A watchOS target on the Capacitor shell. The phone writes today's workout to the shared App Group as JSON; the watch ticks a set and sends `{exerciseId, set, weight, reps}` back through WatchConnectivity; the phone calls the same `act.tick` path as a tap. | `features/training/model.js` (`act.tick`, `act.field`), the workout shape in `engines/training/read.js` |
| Write finished workouts to Apple Health | training-ten #28 | Extend `HHHealth` (today read only) with a write call: `HKWorkout` of type traditionalStrengthTraining, start and end, active energy if known. Called once per saved session; the id `hh_<workout id>` keeps it from being written twice. | `workout.finished` on the bus (`{date, durationSec}`); the stored workout has `sessions[].startedAt` and `endedAt` |
| Google Health Connect (Android) | training-ten #28 | The same write as `ExerciseSessionRecord`, once an Android shell exists. | the same event |
| Live Activity and Dynamic Island rest timer | training-ten #27 | The `HHLiveActivity` plugin to the contract in `features/training/live.js` (start, update, end with the rest end time). | `features/training/live.js` (`nativeLive`) |

Tests to add with each: the write is skipped when the person turned Health off; a session saved twice writes one Health workout; the watch tick and a phone tap on the same set give one logged set.
