# 11. Billing and entitlements, localisation, accessibility

## 11.1 Billing: the shape

Sold worldwide, so tax in every country must be handled. A **merchant of record** sells on our behalf and collects
and pays the tax (PRODUCT.md, T-506). The architecture is the same whichever one is chosen:

```
app → Entitlements.openCheckout(plan) → provider's checkout (their page or overlay)
provider → billingWebhook (signature checked) → account/entitlement + plan claim → app sees entitlement.changed
```

| Topic | Decision |
|---|---|
| Provider | A merchant of record. **Recommendation: Paddle** (5 % + $0.50 per transaction, tax, fraud and chargebacks included, per its price page). Lemon Squeezy is the comparable alternative. Open decision OD-3. |
| Card data | Never touches our pages or servers. Checkout is the provider's. The CSP allows only that provider's script and frame origins on the checkout screen (K-6). |
| Who is the customer | Checkout is opened with our `uid` as custom data. The webhook maps it back; `billing/customers/{providerCustomerId}` (admin only) keeps the link. |
| Source of truth | The provider. Our `account/entitlement` is a copy written **only** by the webhook and the daily sweep. |
| The client is never trusted | The app can't write `account/*` (rules). Paid server features (the AI door) read the entitlement on the server. The `plan` claim is a convenience for showing things, not a gate. |
| Idempotent webhook | Each provider event id is stored in `billing/events/{id}`; a repeat is acknowledged and ignored. Events are applied by their own timestamp, so late or out-of-order events can't undo newer state. |
| Failure | If the webhook can't write, it answers with an error so the provider retries. `entitlementSweep` reconciles daily. |

## 11.2 The entitlement record

`users/{uid}/account/entitlement` (the person reads; functions write):

| Field | Meaning |
|---|---|
| `plan` | `free`, `plus`, `household` |
| `status` | `active`, `trialing`, `past_due` (grace), `canceled` (runs to period end), `expired` |
| `periodEnd`, `trialEnd` | Times |
| `source` | `provider`, `trial`, `household` (granted by the partner's plan), `owner` (granted by us) |
| `grantedBy` | uid of the paying member, for `household` |
| `limits` | The numbers for this plan (AI caps, photo storage), copied from server config so the app can show them |
| `updatedAt`, `v` | |

| Event from the provider | Effect |
|---|---|
| Subscription created or renewed | `active`, new `periodEnd` |
| Payment failed | `past_due`; 7 days' grace with a gentle banner; then `expired` |
| Cancelled | `canceled`; paid features stay until `periodEnd` |
| Refund or chargeback | `expired` at once |
| Plan changed | New `plan` and `limits` |

Household plan: the payer's entitlement is `household`. `joinHousehold`, `leaveHousehold` and the webhook keep the
partner's entitlement in step (`source: household`). If the payer leaves or cancels, the partner returns to their
own plan at period end.

Trial: `startTrial` once per account, verified email, 14 days, no card (PRODUCT proposal). The record is
`trialing`; nothing is charged; at the end it becomes `free` unless a subscription started.

## 11.3 Plan limits and where each is enforced

| Limit | Free | Plus / Household | Enforced by |
|---|---|---|---|
| AI | none | caps (page 10) | the AI door (server) |
| Photo storage | small (proposal 50 MB) | larger (proposal 2 GB) | upload counter in `account/usage` + Storage rules + weekly sweep |
| Household members | 2 | 2 | household functions |
| History kept | **all** (recommended: no limit at launch; storage is about $0.0005 per person per month) | all | — |
| Live sync | same for all plans (listeners only while a screen is visible) | same | `data/sync` |
| Every app and feature | yes | yes | — |

Free users lose nothing they recorded if they never pay, and a lapsed subscriber keeps all data and every non-AI
feature. Downgrade over the photo limit: existing photos stay; new uploads wait.

The two current users are given the Household plan with `source: owner`.

## 11.4 Localisation (the Locale engine)

English first, built so a second language is a translation job and not a code change (DECISIONS: localisation from
day 1).

| Topic | Decision |
|---|---|
| Text | No user-visible text in code. `t('diet.diary.empty')` with catalogues in `locales/<lang>/<namespace>.json`, one namespace per feature, loaded with the feature. Plurals and gender through `Intl.PluralRules` and message variants. A check fails hard-coded strings in `features/` and `design/`. |
| Fallback | Person's language → base language → English. Missing keys are reported by Telemetry in staging. |
| Numbers, dates, times | Only through `locale.fmt.*` (the browser's `Intl`). 12- or 24-hour clock and first day of the week default from the locale and can be changed in Settings. |
| Units | Stored once in SI units (kg, cm, ml, km, kcal). Shown and typed in the person's units (kg or lb, cm or ft-in, ml or fl oz, km or mi). Conversion only at the edge, in `locale.unit`. Each person chooses, so two people in one household can differ. |
| Currency | Amounts stored as whole minor units (cents) with an ISO currency code on the account and on each transaction. The household budget has one base currency; other currencies are shown as entered, never auto-converted without saying so. |
| Time zones | A date-only fact (a diary day, a check-in) is a local calendar date string. A moment (an event, a reminder) is an absolute time plus the zone it was planned in. `settings/locale.tz` follows the device unless fixed; on a zone change Reminders re-computes pending times and asks before moving all-day plans. Two partners may be in different zones: shared events show in each person's zone. |
| Day boundary | "Today" is the person's local day (Time engine). Streaks and daily records use it. |
| Right-to-left | CSS logical properties only (`margin-inline`, `inset-inline`), enforced by a check, so a right-to-left language needs no layout rewrite. |
| Regional content | Food database lookups pass the country; festival and holiday tables, tax tables and starter templates are **data packs** per region in `locales/packs/`, loaded on demand (today's dated Calendar and Budget tables become packs with a yearly refresh task). |
| Names and sorting | `Intl.Collator`; no assumptions about first and last names; one display-name field. |
| Legal texts and emails | Per language, versioned, linked from `locales/`. |
| AI | Answers are requested in the person's language; safety checks work on the structured fields, not on wording alone. |
| Testing | A pseudo-language (lengthened, accented text) runs in the resize sweep to catch clipping (X-5) before a real translation exists. |
| Launch languages | English only is assumed. Open decision OD-9. |

## 11.5 Accessibility

Target: WCAG 2.2 level AA on every door, on top of the owner's readable-text rules (X-1 to X-5).

| Area | Built into | Rule or check |
|---|---|---|
| Contrast ≥ 4.5:1 (3:1 for large text), both themes | Design tokens are chosen as checked pairs; no hand-written colours (U-2) | X-1, `x1-contrast.js` on every door and both themes |
| Text size 17 px on the phone, 18 px option, never under 13 px | Type tokens in `rem`; "Larger text" changes the root size; layouts hold at 200 % zoom | X-2, resize sweep |
| Touch targets ≥ 44 px, nothing hover-only | Component library sizes; hover is only ever an extra | X-3, `x3-touch.js` |
| Labels and names | Components require a label; icon buttons require `aria-label`; the build fails without one | X-4, automated accessibility scan |
| Keyboard | Every control reachable and usable by keyboard; visible focus ring token; logical order; shortcuts listed and switchable | scan + verifier |
| Focus management | Router moves focus to the new screen's heading; sheets and dialogs trap focus and return it on close | `core/ui`, unit tests |
| Screen readers | Semantic HTML first (`button`, `nav`, `main`, lists, tables with headers); live region for toasts and sync status; charts have a text summary and a data table | verifier with VoiceOver and TalkBack per app |
| Motion | `prefers-reduced-motion` honoured by the motion tokens; nothing flashes | review |
| Colour is never the only signal | Status has an icon or text as well as colour | review |
| Forms | Visible labels, clear errors next to the field and announced, no time limits; number fields without spinners (U-6) | components |
| Timed things | Alarms and timers can be dismissed or snoozed from the keyboard and by screen reader | verifier |
| Language | `lang` set on the page and on foreign-language fragments | scan |
| Widgets | Each widget is a labelled region; edit mode works without drag (move with buttons or keys) | verifier |

Process: the accessibility reviewer signs off each app before release (TEAM pipeline step 5); an automated scan runs
in CI on every door at Compact and Expanded sizes; a manual screen-reader pass is part of each app's verification.

## 11.6 Not verified

- The provider choice, prices and fees are inputs to T-506; only the Paddle price page was read this session.
- The photo limits are proposals.
- No accessibility scan exists yet in `tools/check/`; it is listed as a new check on page 13.
