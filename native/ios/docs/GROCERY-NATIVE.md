# Grocery: what only a native app (or an outside company) can do

Status: notes only, nothing here is built or tested.

## Needs the native app

| Feature | Web today | Native |
|---|---|---|
| Store reminder with the app closed | `features/grocery/near-plugin.js`: only while the app is open (a web page gets no location in the background) | Core Location region monitoring (`CLCircularRegion`, 200 m, at most 20 regions per app) with "Always" permission, then a local notification through `HHReminders` |
| Home / Lock Screen widget of the list | none | WidgetKit target reading the App Group cache, as the Today widget does |
| Watch list | none | watchOS target |
| Siri "add milk" without opening the app | a Shortcut that opens the app with the words (`#grocery-add`) | App Intents |

## Store offers and carts: which stores have a public interface (checked December 2026 research; check again before building)

| Store | Public interface | What we do |
|---|---|---|
| Kroger family (US) | Yes, self-serve developer keys: products with regular and promo price, locations, add to cart | Cart (`functions/grocery-kroger.js`) and offers (`krogerOffers`), both off until the keys are set |
| Instacart | Developer platform by application | not built |
| Walmart, Amazon, Costco, Target | No public cart or offers interface for this use | share the list as text |

The offers screen takes any adapter that answers `{offers: [{store, productName, price, was, from?, to?}]}` (`engines/grocery/services.js`, `S.offers`).
