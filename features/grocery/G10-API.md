# Grocery 10: engine API for builders B, C, D

Owner of this file and of everything below: builder A (engine and data). Code against these names. All functions are async, all money is a plain number,
dates are "YYYY-MM-DD". Every write returns `{msg, undo()}` (`canUndo: true`) or `{error}`; one call is one Undo. `E` is the engine (`createGrocery`), `m` the feature model (`createModel`).

## Adding your own screens without editing the same files
`features/grocery/controller.js`, `model.js`, `sheets-*.js` are shared. Do **not** add your sheets there. Make `features/grocery/g10-<area>.js` and export

```js
export default {
  sheets: { family: (m, X) => ({ t: 'Family', sub: '', b: '<html>', f: '<footer html>' }) },  // names must be new
  large: ['family'],                                            // open at the large detent
  prep: { family: async (m, X, arg) => { X.asks = await m.g.asks(); } },   // runs before the sheet is drawn
  actions: (api) => ({ 'g.approve': async (arg, el) => api.done(await ...) }),  // data-act="g.<name>|<arg>"
  changes: (api) => ({ 'g.who': (arg, value) => ... }),         // data-chg="g.<name>|<arg>"
};
```
and add ONE line to `features/grocery/g10-index.js` (`import x from './g10-x.js'; export default [a, x];`).
`api = { m, X, show(name, arg), done(result), refresh(), close(), redraw() }`. `done(r)` redraws and shows the Undo toast.

## Cycles (replace the fixed 1–12 week plan)
`cycle = { id, name, every: n, unit: 'week'|'month', start: date (first due day), store: ''|'Bulk Club', items: [{ p: productId, q }], on: bool }`
- `E.cycles.list()` -> cycles with `next` (next due date), `count`, `names`
- `E.cycles.get(id)`, `E.cycles.save({id?, name, every, unit, start|next, store, items, on})` (open weeks are re-made: unbought cycle lines follow), `E.cycles.remove(id)`
- `E.cycles.addItem(id, productId, q)`, `E.cycles.removeItem(id, productId)`
- `E.cycles.calendar(from, days)` -> `[{date, cycleId, name}]`
- Old settings (`cycle`, `everyWeek`, `cycleLength`) are read as cycles until the first save; `cyclesFromSettings(settings)` (engines/grocery/cycles.js) is the copy-only converter.

## Smart list from meals
`meal = { date, slot, recipeId, name, minutes?, people?: [pid], source?: 'diet'|'lunchbox', items: [{ productId?, name, qty, unit }] }` (qty is the whole amount for that meal).
- `E.smart.build(meals, { busy?: [{date, at, title}], quick?: [meal], keep?: {date: true|false}, people? })` -> `{ meals:[names], rows, skipped, swaps, count }`
  - `rows[] = { key, productId|null, name, qty (packages), label ('3' | '1 bag'), meals:[names], merged, need, have, store, section, price, why, warn|null, picked }`
  - `skipped[] = { key, productId, name, why ('Pantry shelf · plenty'), qty, ... }`
  - `swaps[] = { date, slot, from:{name,recipeId}, to:{name,recipeId,minutes}, why, keep }`
- `E.smart.add(result, { off?: [key], back?: [key] })` adds the picked rows plus the put-back ones. `msg`: "Added 9 from your meals".
- `E.smart.sources(week)` -> `{ meals: n, staples: n, skin: n, other: n }` (the chips on the list)
- `mealsFromDiet(S, { from, days })` (engines/grocery/smart.js): Diet state -> meals. Model: `m.meals({from, days})`.

## Staples, usuals, running low
- `E.staples.due()` -> `[{productId, name, qty, from: 'Every week', date}]` cycle items due in the shopping week and not on its list
- `E.staples.low()` -> `[{productId, name, daysLeft|null, why}]` running low and not on the list
- `E.staples.topUp(productIds?)` adds due + low (or only the ids). "Add 5"
- `E.staples.usuals({trips: 6, min: 4})` -> `[{productId, name, count, of}]` often bought, in no cycle

## Use it up and the pantry
- `E.useUp.first(days = 3)` -> `[{product, daysLeft, expiry, place}]`
- `E.useUp.ideas(recipes, {days, people})` -> `[{recipeId, name, minutes, uses:[names], safe, warn}]` (recipes: `{id, name, minutes?, items:[{productId?, name}]}`)
- `E.useUp.freeze(productId)` (place Freezer, date +90 days), `E.useUp.place(productId, place)`; places: `PLACES` = Fridge, Freezer, Cupboard, Pantry shelf, Bathroom; `placeOf(product, inv)`

## Store-aware lists
- `E.stores.list()` -> `[{name, sections:[in this store's aisle order], custom: bool, count}]`
- `E.stores.add(name)`, `E.stores.rename(old, neu)`, `E.stores.remove(name)` (items move to 'Other')
- `E.stores.order(name)`, `E.stores.setOrder(name, sections)`, `E.stores.move(name, section, -1|+1)`, `E.stores.reset(name)` (back to learned order)
- `E.stores.assign(productId, store)` (always), `E.stores.assignLine(lineId, store)` (this trip only)
- `E.stores.grouped(week?)` -> `[{store, sections:[{section, lines}], n, total}]` — **shopping mode and Send to my store: use this**

## Lunchbox
- `E.lunch.get()` -> `{ kids:[name], days: { '1': [productId] , ... '5' } }` (1 = Monday)
- `E.lunch.set(weekday, productIds)`, `E.lunch.setKids(names)`, `E.lunch.meals(from)` -> meals for `smart.build`

## Cook
- `cook.createMeal(pid)` makes the current slot's meal for a person, with the dish being cooked, through Diet's port `mealCreate` (features/diet/PORTS.md). Cook writes no Diet data. `await cook.can(pid)` = my own, or their Diet edit right (R-9, `mealPeople`).
- `cook.addRecipe(pid, recipeId)`, `cook.removeRecipe(pid, recipeId)`, `cook.options(pid)`: only when `cook.canChangeRecipes()` (Diet has no port for this yet).
- Allergens: never say "safe". `useUp.ideas` returns `allergens: 'hit'|'unknown'|'none'|'unchecked'`; show "No allergen found" only for 'none', with "Based on the labels we have. Check the packs."

## Existing, unchanged
`E.addLine`, `E.lineApi.add/remove`, `E.stockIn`, `E.tick`, `E.editLine`, `E.finishTrip`, `E.rollover`, `E.pantryRows`, `E.budget`, `E.priceBook`, events `shop.lineAdded`, `shop.lineBought`, `shop.weekCompleted`, `stock.low`.
