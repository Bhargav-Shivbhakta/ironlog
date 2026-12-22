# Diet ports (what other apps may call)

Reached through the integration adapter (`features/integration/adapters/diet.js`); Cook gets them in its `diet` object (`cookDiet()`).

## mealCreate: create a meal slot for any household person
```
diet.mealCreate({ person, slot, name?, time?, recipeIds?, rule?, icon? })
  -> Promise<{ ok: true, id, msg, undo: () => Promise<void> }
           | { ok: false, why: 'person' | 'name' | 'permission' | 'failed', msg }>
```
| field | meaning |
|---|---|
| `person` | uid of me or of a household member. Omitted = me. |
| `slot` | meal slot label, e.g. `'Dinner'` (required unless `name` is given) |
| `name` | meal name; default = `slot` |
| `time` | `'7:00 PM'`; default `'12:00 PM'` |
| `recipeIds` | ids from the caller's recipes. A recipe the other person does not have is copied into their recipes. |
| `rule` | rule or reminder text |
| `icon` | kit icon name |

- **Permission:** yourself always; another person only with their **Diet edit** right (view is the default). Checked in the engine, and again by the store and the rules on write.
- `msg` is ready for a toast. `undo()` removes the meal and any recipe copies it made.
- It never throws for a refusal: read `ok`.

## mealPeople: who can be picked
```
diet.mealPeople() -> Promise<[{ id, name, me: boolean, canEdit: boolean }]>
```
Offer only those with `canEdit`.

## addRecipe / removeRecipe: change one person's meal
```
diet.addRecipe(person, mealId, recipeId)    -> Promise<{ ok: true, undo }>
diet.removeRecipe(person, mealId, recipeId) -> Promise<{ ok: true, undo }>
```
Same permission and recipe copy as `mealCreate`. A refusal or a missing meal **throws** (message ready to show).

## state()
`diet.state()` holds my meals and recipes, plus those of each household member who shares them with me (view is enough to read).
