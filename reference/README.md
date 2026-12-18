# reference/: facts that change in the world

Small JSON files holding the outside facts Home Hub depends on, each with where it came from, when someone last checked it, how often to
check it again, and who owns that check. Code and docs read these; nobody retypes them. `tools/check/rc-fresh.js` (check id **FRESH** in
`rules-check`) turns an overdue entry into a WARN and a badly overdue one into a FAIL, so stale facts show up in the same run as every other rule.

Structures and public facts only: no personal data, no values from anyone's account (P-9).

| File | What | Owner role | Entries |
|---|---|---|--:|
| `allergens.json` | US 9, EU/UK 14, the animal and tree-nut extras, the three strengths | Legal and compliance lead | 5 |
| `helplines.json` | Eating-disorder lines and emergency numbers per country | Legal and compliance lead | 8 |
| `health-limits.json` | Calorie floors, pace limits, protein bands, BMI lines, water cap, minimum age | Legal and compliance lead | 31 |
| `app-store-rules.json` | Apple and Google rules we build against | Legal and compliance lead | 39 |
| `service-prices.json` | Vendor prices and fees from the cost model | Program lead | 67 |
| `legal-rules.json` | Device, privacy, subscription and advertising rules per country | Legal and compliance lead | 29 |
| `skin-clash.json` | Skin clash check: ingredient classes and 25 pairs, our own words (DRAFT until a dermatologist or pharmacist signs) | Legal and compliance lead | 2 |
| `tax-rules.json` | Income-tax tables for Budget's estimate, per country and year (US 2025 so far) | Legal and compliance lead | 1 |

## One entry

```json
{ "id": "helpline-us", "value": { "...": "the fact, as text, a number or an object" },
  "source": "https://... (or the repo doc it was copied from, while no URL is known)",
  "lastVerified": "2026-12-16", "reviewEvery": 180, "owner": "Legal and compliance lead",
  "verified": true, "note": "anything a reviewer must know" }
```

- `verified: true` means a person read the source and `lastVerified` is the day they did. The clock runs from that date.
- `verified: false` means the value was copied from our docs and the docs say it was **not** read on a primary page (tags `[K]`, `[V-sec]`, `[ESTIMATE]`, "check", "draft until the dietitian signs").
  It has `"lastVerified": null` and a `firstSeen` date; the clock runs from `firstSeen`, and the check shows it as a WARN until someone verifies it.
- `owner` is a role from `docs/TEAM.md`, never a person. `reviewEvery` is whole days.
- Seeded on 2026-12-17 **by copying what the docs already cite**. Nothing was re-researched, so `verified: true` entries are only as good as the doc's own `[V]` tag.
  Dates marked verified are the days the docs say they were read (2026-12-16/17), not days the data lead read them.

## The monthly freshness task

Once a month the owner role of each file does this, in this order:

1. Run `node tools/check/rules-check.js --only=FRESH --verbose`. It lists every entry that is past due (WARN), more than twice past due (FAIL) or still unverified.
2. For each listed entry: open `source`, compare with `value`.
   - Same: set `lastVerified` to today and `verified` to `true` (drop `firstSeen`, set `lastVerified`).
   - Changed: update `value`, set `lastVerified`, put what changed and why in `note`, then follow "When a value changes" below.
   - Source gone or unreadable: leave the dates alone, write why in `note`, and tell the Program lead. Do not move `lastVerified` forward without reading the source.
3. Entries the docs flag as pending (UK subscription regime delayed to spring 2027, India DPDP duties about May 2027, EU AI Act dates, the Apple US link-out fee, Play payments) use short intervals (30 to 90 days): check them even if the check is green.
4. Run `--only=FRESH,P-9,O-1` again and commit with the file names in the message. The Documentation lead logs the run in `docs/SIGNOFF.md`.

When the date check is not enough: before every store submission re-read `app-store-rules.json` against the live guidelines; before every launch country, verify its helpline and legal entries.

### When a value changes

| File | Also update |
|---|---|
| `health-limits.json` | `engines/diet/config.js` (until it reads this file, the two must match), `docs/legal/health-compliance.md`, and tell the Compliance reviewer: Diet targets change |
| `helplines.json` | The in-app help screens read it; the date shown to the person is `lastVerified` |
| `allergens.json` | Diet, Grocery and the AI food prompts (every place that tags allergens) |
| `app-store-rules.json` | `docs/product/app-store-readiness.md` |
| `legal-rules.json` | `docs/legal/health-compliance.md`, and ask the Legal and compliance lead whether a policy text changes |
| `service-prices.json` | The cost model sheet (outside the repo) |

## Later: code reads these files

`engines/diet/config.js` holds the health limits in code today, each with its doc source. It must read `health-limits.json` (every entry names its
`configKey`) once the entries are signed by the dietitian, so that one edit changes every screen. The same goes for the helpline screens and the allergen lists.
Until then the code is the copy, and the values must match; a test comparing the two is the first thing to add when the move happens.

## Known gaps

- `allergens.json` has no official source URL yet (the CEO text is the source) and the specific tree-nut list is empty: Diet and the compliance reviewer define it.
- `helpline-eu` is a placeholder: no EU country line was verified.
- `app-store-rules.json` cites two different Google Play answer numbers for the health apps policy (13996823 and 13996367); one entry each, resolve at the next review.
- `service-prices.json` copies the cost model's one-off cost and list-price notes only; the per-scale monthly projections stay in the cost model (they are our assumptions, not world facts).
