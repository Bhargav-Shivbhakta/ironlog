# Health compliance: general wellness, warnings, consent, subscriptions, age

Owner: Legal and compliance lead. Written 2026-12-17. Draft for review. Related: [LEGAL.md](../LEGAL.md) (LEG-006, LEG-007, LEG-011), [app-store-readiness.md](../product/app-store-readiness.md) §8–§14, [SECURITY-PLAN.md](../security/SECURITY-PLAN.md), [PLAN.md](../PLAN.md) "Body slice" (B4–B8).

> **Not legal advice. The legal lead is not a lawyer.** This page flags risks, rules and draft wording so the owner can decide and a real lawyer can finish the job (section 8). Nothing here is a clearance to launch in any country.

> **Public repo (P-9).** No personal data in this file. Numbers quoted from the setup mockup are the mockup's made-up samples.

## How sure is each statement

| Tag | Meaning |
|---|---|
| **[V]** | Read on an official or primary page, or a law-firm summary of it, during this review (2026-12-16/17). Source in section 9. |
| **[V-sec]** | Read only through a secondary source (law-firm alert, aggregator). Check the official text. |
| **[K]** | From general knowledge, **not re-read now**. Check before relying on it. |
| **[ESTIMATE]** | A guess at a number or cost. |

Laws and store policies change often. Re-check every **[K]** and **[V-sec]** line against the official text in the month we launch.

---

## 1. What keeps us a "general wellness" app and not a medical device

### 1.1 The test is **intended use**, not the code

In every country below, the question is what we say the product is for: our store text, website, onboarding, in-app wording, push messages, support replies **and what the AI says**. A harmless calculator becomes a device if we describe it as treating, diagnosing, or managing a disease. So the rule is: **every word we publish, and every AI answer, stays on the wellness side of the line.**

### 1.2 Country by country

| Country | Rule that matters | What it means for us | Status |
|---|---|---|---|
| **US** | FDA's general wellness policy: FDA does not enforce device rules for products that are intended **only** for general wellness **and** low risk. Revised guidance issued 6 Jan 2026. Wellness claims include weight management, fitness and sleep. A product loses wellness status if its labelling, ads or functions name specific diseases or diagnostic thresholds, call results abnormal or diagnostic, give treatment guidance, or claim "medical-grade" or clinical accuracy. Sensor estimates (for example blood pressure) are tolerated only if wellness-only and not a substitute for a cleared device. | Stay inside weight, fitness, nutrition, sleep, general skin care. No disease names in claims. No "abnormal" alerts from imported health data. | **[V-sec]** (King & Spalding and Cooley summaries of the Jan 2026 guidance; read the FDA text) |
| **EU** | MDR (EU) 2017/745, **Rule 11**: software that provides information used for diagnosis or therapeutic decisions is at least class IIa. Software with no medical intended purpose is not a device. MDCG 2019-11 explains how to qualify software. | Same line. Do not suggest what to do about a condition, do not compute doses, do not "monitor" a disease. A medical purpose we state **makes** it a device. | **[K]** for Rule 11 wording; MDCG 2019-11 exists ([V] by title only). Check the text. |
| **UK** | UK MDR 2002. MHRA guidance "Medical device stand-alone software including apps": a medical purpose in the manufacturer's claims makes it a device. | Same as EU. | **[V-sec]** page exists; criteria are in its PDF, **not read** |
| **Canada** | Health Canada SaMD guidance: judged on labelled intended use. Software that supports prevention, diagnosis, treatment or mitigation of a disease is a device. **General wellness or healthy-lifestyle apps, and an app that tracks calorie intake and energy expenditure for weight self-management, are listed as not medical devices.** | Calorie and activity tracking is expressly not a device. Disease-linked features would be. | **[V]** |
| **Australia** | TGA excludes software for **general health or wellness** (item 14B) that non-invasively measures or monitors a physical parameter such as movement, sleep, heart rate, blood pressure. It is **not** excluded if intended for clinical practice or for diagnosis, screening, monitoring, prediction or treatment of a **serious** disease (diabetes counts as serious). **Every feature must meet the exclusion**, not only the main one. | One non-compliant feature (for example a heart warning for people with heart conditions) can pull in the whole app. | **[V]** |
| **India** | CDSCO regulates "medical devices" under the Medical Devices Rules 2017, with software notified in stages. I did not find a clear wellness-app rule. | Treat as high-caution. Same line as above. | **[K], unverified.** Ask Indian counsel. |

**Common thread across all six:** diet, calorie and macro targets for **healthy adults**, workouts, hydration and cosmetic skin routines are on the wellness side. Anything about **a named disease or condition, abnormal readings, diagnosis, dosing, treatment or "monitoring" a condition** is on the device side.

### 1.3 What we must NEVER claim or do

**Claims (store text, website, onboarding, push, support, AI):**

1. No disease or condition named as something the app treats, prevents, manages, reverses, cures or helps with ("for diabetes", "lowers blood pressure", "fixes acne", "PCOS diet", "treats eczema", "reverses fatty liver").
2. No "clinically proven", "medical-grade", "doctor-approved", "FDA-cleared" or "FDA-approved". No claim of accuracy we have not measured and can show (FTC wants substantiation for health claims **[K]**). **Photo calorie accuracy is unmeasured (diet-ten §6): publish no accuracy figure until we have tested 100 meals.**
3. No promise of a weight, size or date outcome ("lose 10 kg in 30 days"). The setup mockup shows a date **range**, which is the right pattern.
4. No before/after photo marketing, no "detox", "cleanse", "burn fat fast".
5. No testimonials about health outcomes unless a lawyer approves (FTC endorsement rules **[K]**).

**Features:**

6. **No diagnosis or screening.** The skin photo feature never names a condition, grades severity, scores skin, or says whether a spot is "normal" or "worrying". It may describe visible change over time ("this area looks redder than last week") only after consent, and never suggests a cause (skin-ten §6 already says this).
7. **No alerts about health values.** Imported heart rate, sleep, weight, blood pressure, glucose or cycle data is shown as reported. We never say "abnormal", "irregular", "high", "low" against a clinical threshold, and never push "see a doctor because your reading is X". (FDA names exactly this as the line **[V-sec]**; TGA gives the same example **[V]**.)
8. **No dosing, no drug advice.** The skin routine may store "my prescribed product" as the person's own note. We never recommend, schedule or adjust a medicine or its dose.
9. **No condition-specific plans** (diabetic, kidney, pregnancy, eating-disorder recovery, cardiac rehab, post-surgery). If the person says they have such a condition, the app switches to tracking only (section 2.2).
10. **Ingredient clash check** stays "general cosmetic guidance from labels and common advice". It must never become a drug-interaction checker or tell someone it is safe to combine a prescription product with anything.
11. **No menstrual cycle prediction used for contraception or fertility.** Cycle data is off by default (skin-ten §6). If cycle features ever predict fertile days, that can be a regulated device (a cycle-based contraception app has been FDA-authorised **[K]**). Keep it a diary, with no predictions of fertility.
12. **No weight targets below a healthy BMI, no unsafe pace** (section 2.3). Safety limits are enforced in code, and **AI never sets or overrides a target** (diet-ten §6 already says this).
13. **No health data for ads, profiling, sale or sharing for marketing.** Apple 5.1.3(i) and 5.1.2(vi) **[V]**, FTC **[V]**, Washington **[V-sec]**. Write it in the policy.
14. **Do not write estimates to Apple Health** or store health data in iCloud (Apple 5.1.3(ii) **[V]** in app-store-readiness §8).
15. **Do not process anyone under 18**, and do not offer coaching or plans to minors (section 6).

**AI output rules (the AI is part of our "intended use"):**

16. System prompt and output filter: no diagnosis, no condition naming as a cause, no medicine advice, no "you have", no extreme-diet or fasting advice beyond the app's limits. If asked, the AI replies with a fixed refusal: "I can't help with that. A doctor or pharmacist can."
17. AI numbers are recomputed by code and labelled estimates.
18. Log AI refusals and keep a monthly sample review (no personal data in the review set).

### 1.4 Feature-by-feature reading

| Feature | Verdict | Condition |
|---|---|---|
| Calorie/macro targets (Mifflin-St Jeor, activity factor) | Wellness (Canada lists this exact type as not a device **[V]**) | Healthy adults only; floors and pace limits; W1–W5 |
| Weekly adaptive targets | Wellness | Never below floor; never faster than the pace limit; pause if weight falls too fast (2.3); faster pace follows 2.6 |
| Meal plans | Wellness | No condition plans; allergen note (W12) |
| Photo logging with AI | Wellness, higher claim risk | "Estimate" label; no allergen or accuracy claims |
| Training and auto progression | Wellness | W9; suggestions are the person's to override; deload after a break |
| Skin routines | Wellness (cosmetic) | No diagnosis, no medicated-product advice (W10) |
| Ingredient clash check | Wellness if cosmetic guidance | No drug interaction claims; source table expert-reviewed (skin-ten §6) |
| Skin photos with AI | **Highest risk feature in the app** | Describe change only; never name a condition; consent each time |
| Water | Wellness | Cap target; W14 |
| Pledge | Not health, but Apple 1.4.5 bars urging "challenges" that risk physical harm **[V]** | Pledge targets pass the same safety limits and **can never select or lock in the faster pace**. **Money stakes are out until a lawyer says yes** (pledge-next §Risks) |
| Apple Health / wearable import | Wellness if display-only | No alerts or clinical wording (1.3 #7); not a monitoring service (W13) |

---

## 2. Required in-app warnings: where each shows, with draft wording

Wording is plain, at reading age about 12, and short. Draft only: a lawyer and a dietitian should approve before launch. Design rules from DESIGN.md apply (large, high contrast, never clipped, real icons).

### 2.1 Where each shows

| ID | Warning | Where it shows | Type |
|---|---|---|---|
| W1 | Not medical advice | Sign-up (before account creation), Settings → About, footer line on every screen that shows a target, plan or estimate, Terms | Consent checkbox at sign-up + short inline line elsewhere |
| W2 | See a doctor first (pregnant, under 18, conditions, eating disorder) | Diet setup screen 1 (before any number), Training first run, Skin first run, Terms | Blocking screen with a safety question (2.2) |
| W3 | Targets are estimates | Diet setup result (screen 6), Today widget target, "How we worked it out" | Inline label |
| W4 | Calorie floor | Diet setup (when a target would fall below the floor), adaptive weekly update | Inline notice, plus an explanation |
| W5 | Goal refused (too low, too fast) | Diet setup screen 2 (the mockup's two gentle refusals), goal edit in Settings | Inline notice that stops the choice |
| W6 | Eating-disorder support lines | Under W5 and W7, Settings → Help and safety, Diet setup screen 1 link, Terms | Link plus list by country |
| W7 | Gentle check after very low logging or fast loss | Diet Today after the trigger (2.3) | Inline card, dismissible, never red or shaming |
| W8 | High protein and kidney | Protein rule picker (when a high rule or custom value is chosen), Diet setup result when protein is above 1.6 g/kg | Inline notice, "I understand" tap before the high rule saves |
| W9 | Exercise injury | Training first run, start of a workout (collapsed after first time), auto progression card | Blocking at first run; inline after |
| W10 | Skin: patch test, not a dermatologist, prescription products | Skin first run, adding a new product, clash check result, skin photo screen | Blocking at first run; inline after |
| W11 | AI may be wrong | Every AI answer, AI consent screen, Settings → AI | Inline label on each AI result; consent screen on first use |
| W12 | Photo calorie estimates | Photo log result screen, plan from photo | Inline label on each result |
| W13 | Health import is not monitoring | Apple Health / wearable connect screen, Settings → Health data | Consent screen |
| W14 | Water | Water setup and target edit | Inline notice |
| W16 | Faster-than-recommended pace: choice warning | Diet setup pace screen (on choosing it), goal edit in Settings, any coach or plan sheet that shows the pace | Blocking confirm (two taps) |
| W17 | Faster-pace banner and daily card | **Every setup step after the choice**; Diet Today and the Diet app **every day** the pace is active; weekly check-in | Persistent line + once-a-day card + weekly check-in (2.6.4) |
| W15 | Emergency | Settings → Help and safety, Terms | Static text |

### 2.2 The safety question at the start of Diet, Training and Skin

Screen 1 of the Diet setup mockup does not yet ask this. **Add a "Before we start" screen ahead of "About you"** (this is a layout change: needs a mockup and CEO OK, per CLAUDE.md).

> **Before we start**
> Home Hub is for healthy adults. Tick any that apply to you.
> ☐ I'm pregnant or breastfeeding
> ☐ I'm under 18
> ☐ I have a medical condition, or take medicine, that affects food, weight or exercise
> ☐ I have, or have had, an eating disorder
> ☐ None of these

If any box is ticked: **do not produce a calorie deficit, a gain target, or a macro split.** Offer "Tracking only" (log food and exercise with no targets) and the text in W2. If "under 18": stop entirely (section 6). If "eating disorder": also show W6 on the same screen and do not show weight-loss goals, streak counts, or calorie totals unless the person turns on tracking after seeing W2.

**Data point for the lawyer:** the answers are health data (GDPR Art. 9 **[K]**, Washington MHMDA **[V-sec]**). Safest design: **do not store the answers.** Store only "safety screen completed, version N, date" and the resulting mode (tracking only or full). Even the mode hints at a condition, so keep the mode on the device and in the person's private profile, never in analytics, logs or AI prompts. Confirm with the lawyer.

### 2.3 Hard limits enforced in code (draft, for dietitian sign-off)

These are **common practice, not a legal standard [K]**. A registered dietitian should confirm each number before launch; the mockup lists "final calorie floor and pace numbers (legal and dietitian)" as untested.

| Limit | Draft rule |
|---|---|
| Calorie floor | Never below **1,200 kcal (female)**, **1,500 kcal (male)**, **1,350 kcal (prefer not to say, the mockup's average of both)**. Also never below the person's resting energy (BMR) unless a dietitian says otherwise. A target the maths would put lower is raised to the floor and W4 is shown. |
| Deficit size | No separate percentage cap: the **calorie floor and the pace limits govern**. (A 25% cap would contradict the mockup: its sample burns 2,405 kcal and 0.8 kg a week is a deficit of about 880 kcal, roughly 37%.) |
| Loss pace | **Recommended pace:** up to **0.8 kg a week** (the mockup's "safe limit"). For people under about 80 kg this is already above 1% of body weight a week, so **their recommended maximum is also capped at 1% (2.6.2)**; the mockup's 0.8 limit then needs a body-weight rule **[proposal]**. **Faster pace (CEO change, 2.6):** optional, up to the **hard cap** in 2.6.2. |
| Lowest goal weight | BMI 18.5 at the person's height. The mockup uses 57 kg at 175 cm, which is BMI 18.6, so the sample is inside the rule. |
| Already underweight | If current BMI is under 18.5: no loss goal, only "Keep" or "Gain". If under 17: also show W5 and W6 on the result. |
| Gain pace | Not above about 0.5 kg a week **[K, ESTIMATE]**. |
| Adaptive targets | The weekly adjust may never cross the floor or the pace limit. If weight falls faster than the loss pace two weeks in a row, **stop lowering** and show W7. |
| Very low logging | If logged intake is under 80% of the floor on 4 or more days in 7, show W7 once a week at most (the person may have missed meals; do not accuse). |
| Water | Cap the daily target (draft: **no more than 4 L** from the formula, **[ESTIMATE]**, dietitian to confirm), and never present "more is better". |
| Fasting, "dry", cleanse and similar | Not offered. |
| Formula use | Mifflin-St Jeor is for healthy adults; we never run it for the "tracking only" modes above. |
| Language | No shaming words ("cheat", "bad food", "earned"), no "deficit achieved" celebration, no leaderboard on weight or calories. |

### 2.4 Draft wording

Replace `{...}` with the live value. Keep every line at body size or larger.

**W1. Not medical advice** (sign-up checkbox; short form below on target screens)
> **Home Hub is not medical advice.**
> It gives general wellness information only. It does not diagnose, treat or prevent any condition, and it does not replace a doctor, dietitian, physiotherapist or dermatologist. Talk to a professional before you change how you eat, exercise or care for your skin if you have a health condition.
> ☐ I understand
>
> Short form on screens: *Estimates only. Not medical advice.* (already in LEG-007 option)

**W2. See a doctor first** (before Diet, Training, Skin first run)
> **Talk to a doctor first if any of these apply to you:**
> you are pregnant or breastfeeding, you are under 18, you take medicine or have a medical condition (for example diabetes, or heart, kidney or thyroid disease), or you have had an eating disorder.
> Home Hub's targets are for healthy adults. If one of these applies, we can still help you **log** without setting targets.
> [Log only] [None of these apply]

**W3. Targets are estimates**
> **This is an estimate, not a prescription.**
> We work out your calories from a standard formula, your body measures and your activity. Real needs differ from person to person. If you have a health condition, ask your doctor or dietitian what is right for you.

**W4. Calorie floor**
> **We keep your target at {floor} calories a day or more.**
> Eating less than that without a doctor's supervision can harm your health. We have set your target to {floor}. You can choose a slower pace or a later date instead.

**W5. Goal refused**, with the mockup's wording kept, plus a link to W6:
> **Let's keep your goal healthy.**
> At {height}, {kg} is the lowest goal we can plan for, so we stop here. Try {kg} or more, or choose Keep. If food or weight is weighing on you, a doctor can help. [Get support]
>
> **{x} kg a week is the fastest we plan.**
> Going faster than that can cost muscle and energy. Pick a slower pace, or a later goal date.

**W6. Eating-disorder support** (see 2.5 for numbers)
> **Worried about eating, food or your body?**
> You are not alone, and talking to someone is free. Here are support lines for {country}. These are not emergency services. In an emergency, call {emergency number}.

**W7. Gentle check**
> **Your log looks low this week.**
> If that was on purpose, please check in with a doctor or dietitian. If you just forgot to log some meals, no problem. [Add a meal] [Support] [Dismiss]

**W8. High protein and kidney**
> **A higher protein setting is not right for everyone.**
> If you have kidney disease, a history of kidney stones or liver disease, or if a doctor has told you to limit protein, **do not use this setting**. Ask your doctor first if you are pregnant or over 65.
> [Use a lower setting] [I understand, use this]

**W9. Exercise injury**
> **Exercise carries a risk of injury.**
> Stop if you feel pain, dizziness, chest discomfort or unusual shortness of breath, and get medical help. See a doctor before you start if you have a heart condition or high blood pressure, are pregnant, or have not been active for a long time. Home Hub cannot see how you move: choose weights you can control.
> Auto progression card: *This is a suggestion based on what you logged. If it feels too heavy or it hurts, lower it.*

**W10. Skin**
> **Patch test every new product first.**
> Put a small amount on the inside of your forearm and wait at least 24 hours (some brands say 48; follow the product label) before using it on your face. Stop and rinse if you get burning, swelling, rash or blisters. Get medical help for a strong reaction, a swollen face or lips, or trouble breathing.
>
> **Home Hub is not a dermatologist.**
> It cannot diagnose a skin condition or tell you what is causing a rash, spot or mole. See a doctor about anything new, changing, painful, bleeding, or that does not heal. For prescription products, follow your prescriber, not this app.
>
> *Clash check, under each result:* **General guidance only.** It may miss products, your allergies, or prescription ingredients. Check the label, and ask a pharmacist or doctor if you use prescription skin products.

(Patch test duration **[K]**, unverified; confirm with a dermatologist reviewer. Skin-ten already plans expert review.)

**W11. AI**
> **AI can be wrong. Check anything that matters.**
> This answer was made by an AI. It can make mistakes about calories, ingredients, allergens and amounts. It is not medical advice.
> Short label on every AI result: *AI estimate. Check it.*
> Consent screen first line: *This feature sends {what} to {provider} to make a suggestion. You can turn it off any time.* (Apple 5.1.2(i) **[V]**; EU AI Act Art. 50: tell people when they deal with an AI system **[V-sec]**.)

**W12. Photo calorie estimate**
> **This is a rough estimate from a photo.**
> Portion size, oil, sauces and similar-looking foods can change the number a lot. Check it and fix it before you save. Do not use it for allergies or a medical diet.

**W13. Health import**
> **Home Hub shows your health data. It does not watch over it.**
> It is not a medical device and will not warn you about health problems. Do not use it to make medical decisions. If you feel unwell, contact a doctor or your local emergency service.

**W14. Water**
> **Drink to thirst and your doctor's advice.**
> Needs change with heat, exercise, size, and some medicines and conditions. Drinking far more than you need can be harmful. If a doctor limits your fluids, follow that instead.

**W15. Emergency**
> **Home Hub cannot call for help.** In an emergency, call your local emergency number ({999 / 911 / 112 / 000 / 112 in India}).

### 2.5 Eating-disorder support lines by country

Use the person's **country setting** (ask at setup; do not guess from location). Show the line for that country plus the generic fallback. These are **not** crisis lines; every list carries the emergency number. Re-check numbers and hours every 6 months, and put the check date in code.

| Country | Line | Number and hours | Status |
|---|---|---|---|
| **US** | **National Alliance for Eating Disorders** helpline | **(866) 662-1235**, Mon–Fri 9am–7pm Eastern. Not a crisis service; for crisis call or text **988**, or **911**. | **[V]** (the Alliance's own page) |
| US note | NEDA closed its helpline in May 2023. The Alliance page says calls to NEDA's old number **800-931-2237 now redirect to the Alliance**. | Do **not** list NEDA's number as a primary line; link its website only. The brief said NEDA's line is "disconnected": the Alliance page says it redirects, so either way list the Alliance. | **[V]** |
| **UK** | **Beat** helpline | England **0808 801 0677**, Scotland 0808 801 0432, Wales 0808 801 0433, Northern Ireland 0808 801 0434. Mon–Fri 3pm–8pm. Free. Webchat available. Also Samaritans 116 123, NHS 111, **999** in emergencies. UK only. | **[V]** |
| **Canada** | **NEDIC** (National Eating Disorder Information Centre) | **1-866-633-4220** (Toronto 416-340-4156). Phone Mon–Thu 10am–6pm, Fri 10am–5pm Eastern; live chat weekday evenings and weekends (the page contradicts itself on Friday hours, so show "see nedic.ca for chat hours"). Emergency **911**; crisis **988** **[K]**. | **[V]** (hours inconsistent) |
| **Australia** | **Butterfly National Helpline** | **1800 33 4673** (1800 ED HOPE), 7 days, 8am–midnight AEST/AEDT. Webchat. Emergency **000**. | **[V]** |
| **India** | **No dedicated eating-disorder line found.** Use general mental-health lines: **Tele-MANAS 14416** (24/7), Jeevan Aastha 1800 233 3330 (24/7), emergency **112**. | A listing page (findahelpline.com) shows these; **not checked against the government's own page**. | **[V-sec]** |
| **EU** | Varies by country; there is no EU-wide line. Examples I recall: Ireland **Bodywhys**; Germany and others have national lines. **I did not verify any.** | Until verified per country: show "Talk to your doctor or call **112**" and a link to the country's health-service page. Add each launch country's line before launch. | **[K], unverified** |

Rules: show the line next to a "Not sure what to say?" short script ("I've been struggling with food and I'd like to talk"). Do not show a hotline on every screen: show it at W5, W7, Settings and Terms.

---

### 2.6 Faster-than-recommended weight-loss pace (CEO change, 2026-12-17)

**CEO decision:** a person may choose a pace faster than the recommended 0.8 kg a week, up to a hard upper limit (team proposal: about 1% of body weight a week). A warning shows on every setup step after the choice, and every day the faster pace is active.

**My view, plainly:** this is allowed by every rule I could find, but it is the single most dangerous setting in the app for people at risk of an eating disorder, and it raises our exposure to a harm claim. It is acceptable **only with the limits, eligibility rules and safeguards below**. Items marked **[proposal]** are mine for the CEO, dietitian and eating-disorder clinician to accept or change; none is a legal standard.

#### 2.6.1 Does any launch country, Apple or Google forbid it or require more?

| Place | Finding | Status |
|---|---|---|
| **Apple 1.4 "Physical Harm"** | "If your app behaves in a way that risks physical harm, we may reject it." **1.4.1** (medical apps and health information): disclose the data and method behind accuracy claims, and remind users to check with a doctor. **1.4.5**: apps "should not urge customers to participate in activities (like bets, challenges, etc.) ... that risk physical harm." The portion of the guidelines I could read has **no weight-loss, diet or eating-disorder rule**, so there is no named ban on a fast pace; 1.4 is the rule a reviewer would use if they judged the pace dangerous. Last part of the page (after 5.1.4) not read. | **[V]** |
| **What follows from Apple** | (a) Never **urge** or **default** to the faster pace, and never reward it (that is "urging"). (b) Show the method and the doctor reminder (W2, W16). (c) Pledge, groups and streaks must not turn the faster pace into a challenge. (d) Put the safeguards (2.6.5) in the App Review notes. | analysis |
| **Google Play Health apps policy** | Apps that make health claims must **disclose the claim basis, risks and required disclaimers such as "consult a doctor"**. Apps not regulated as medical devices must carry a **disclaimer in the app description** stating the app is "not a medical device and does not diagnose, treat, cure, or prevent any medical condition". "Misleading health claims that ... can cause harm to users" are banned. I found no rule on eating disorders or pace. | **[V]** (support.google.com 13996823) |
| **US** | No federal or state rule I found sets a maximum weight-loss pace for a self-directed app. Exposure is by **FTC Act deception** (claims and safety statements must be true), **product liability or negligence** (a foreseeable-harm claim: a warning helps but does not remove it), and the general wellness line (1.2): a pace is wellness, **but a faster pace "for obesity" or for any condition would not be**. | **[K]**; absence of a rule is **not verified** |
| **EU** | No pace rule found. **Unfair Commercial Practices** (misleading or aggressive practices), **consumer-law limits on disclaimers** (terms cannot waive liability for personal injury) and **GPSR/product-safety** thinking for consumer products **[K]**. | **[K], unverified** |
| **UK** | **ASA/CAP Code** rules for weight-loss ads (no encouraging very fast loss, no ads to under-18s, no unrealistic claims) **[K]**; ASA has a page on health apps ("A pulse check for health apps") **[V]** by title only. **Online Safety Act** treats content that encourages eating disorders as priority harm to children **[K]**: another reason for the 18+ gate. | **[K], unverified** |
| **Canada** | No pace rule found. Misleading-advertising rules (Competition Act) apply to claims **[K]**. | **[K]** |
| **Australia** | No pace rule found. ACL consumer guarantees (services with due care and skill) and misleading conduct rules **[K]**. | **[K]** |
| **India** | No pace rule found. **ASCI** guidelines on health and weight-loss advertising and the **Consumer Protection Act 2019** misleading-ad rules **[K]**. | **[K], unverified** |
| **Terms disclaimers** | A "use at your own risk" clause **does not protect us** against personal-injury claims in the EU, UK or Australia (consumer law overrides it) **[K]**. The protection is the **design** (limits, eligibility, warning, safeguards) and our **insurance** (section 8). | **[K]** |

#### 2.6.2 Hard limits (the code refuses to go past these, whatever the person chooses)

| Limit | Value | Basis |
|---|---|---|
| **Absolute pace cap** | the lower of **1.0% of current body weight a week** and **1.0 kg a week**; recalculated each week from the latest weight | Team proposal of 1%. For 80 kg that is 0.8 kg, **the same as the recommended pace**, so the faster pace only exists for people heavier than 80 kg (for example 1.0 kg a week at 100 kg; at 60 kg the cap, 0.6 kg, is **below** the 0.8 kg recommendation). **The CEO must see this**: "faster" only opens up above about 80 kg at 1%. The 1.0 kg cap keeps it under common advice of about 0.5 to 1 kg a week **[K]**. Support: Harvard Health says a healthy rate is 1 to 2 pounds (about 0.45 to 0.9 kg) a week and that faster loss risks muscle loss and a lower metabolism **[V-sec]**; CDC gives the same 1–2 lb figure **[K]**; gallstone risk rises with rapid loss, and a paper on a "medically safe rate of weight loss ... based on risk of gallstone formation" exists **[V]** (title only; I recall its limit near 1.5 kg a week **[K]**). Lean-mass studies in athletes favour about 0.7% of body weight a week over 1.4% **[K]**. |
| **Calorie floor** | **1,200 kcal (female), 1,500 kcal (male), 1,350 (prefer not to say)**, and not below resting energy (BMR) | Common practice, not a standard **[K]**. Very-low-calorie diets (under about 800 kcal) are for medical supervision **[K]**. A report on one large diet app, whose daily target is 1,200 kcal, had dietitians calling that too low for some people **[V-sec]** (Business Insider via Yahoo). So **the dietitian must set these numbers**. The floor applies to the **eating target and is never lowered for exercise**. |
| **Faster pace and the floor together** | If the pace would need a target below the floor, the **floor wins** and the pace shown is the real, lower one ("At your size, the fastest we can plan is {x} kg a week") | This is why the faster pace is smaller or absent for light and small people. |
| **Underweight goal** | **Goal weight never below BMI 18.5** at the person's height (WHO underweight line **[K]**). If **current BMI is under 18.5: no loss goal at all**. | The mockup's 57 kg at 175 cm is BMI 18.6. |
| **Closeness to goal** | The faster pace **drops back to the recommended pace** when the person is within **3 kg of the goal**, or within **BMI 1.0 of the 18.5 line**, whichever comes first | **[proposal]**: stops overshoot. |
| **Duration** | The faster pace **expires after 4 weeks**; the person must re-confirm (W16 again) to continue, and cannot stay on it more than **12 weeks in a row** without a 2-week return to the recommended pace | **[proposal, ESTIMATE]**; dietitian to set. |
| **Measured loss** | If measured loss exceeds the hard cap for **2 weeks in a row**, the app **switches back to the recommended pace automatically** and shows W7 | Guards against bad weight data and an eating problem. |
| **Eligibility** | The faster pace is **not offered** if any box on the safety screen (2.2) is ticked, if the person is under 18 (never reaches the app), or if **BMI is under 25** **[proposal]** | Faster loss is easier to defend for higher BMI; for a healthy BMI the recommended pace is enough. **This narrows the CEO's choice; needs CEO OK.** |
| **Water, fasting, extreme methods** | No fasting plans, no water-restriction, no laxative or "detox" content | Unchanged. |

All limits are **server-checked and in the engine**, with golden tests, so the web, Android and iPhone apps cannot disagree and a modified client cannot go past them (SECURITY-PLAN principle 2).

#### 2.6.3 Warning wording

**W16. Choosing a faster pace** (blocking; two taps; never the default; never shown as "recommended")
> **This is faster than we recommend.**
> You picked {x} kg a week. We recommend {rec} kg a week or less. Losing weight this fast can make you tired, dizzy and hungry, can cost you muscle, and can cause gallstones and gaps in nutrients.
> **Do not use this pace** if you are pregnant or breastfeeding, have had an eating disorder, have a medical condition, or take medicine. Talk to a doctor first.
> We will never plan below {floor} calories a day. You can go back to the recommended pace at any time. This is not medical advice.
> [Use the recommended pace] [I understand, use {x} kg a week]

The recommended-pace button is **first and the same size**; the faster button is not highlighted.

**W17a. Setup banner** (one line, at the top of **every setup step after the choice**: goal summary, budget, schedule, result; not dismissible; text plus icon, not colour alone)
> **Faster pace: {x} kg a week.** Faster than recommended. Not medical advice. [Change pace]

**W17b. Daily card** (first open of the Diet app or Today widget each day the pace is active; then a one-line version stays on the Diet target screen all day)
> **Faster pace today ({x} kg a week).**
> Eat at least {floor} calories. Stop and get help if you feel dizzy, faint, very weak or cold, or if thoughts about food or weight are taking over. [Go to the recommended pace] [Get support] [OK]
>
> One-line version: *Faster pace on. Eat at least {floor} calories. [Change]*

**Lock screen, widgets and push:** lock-screen and push text must stay generic (Apple 4.5.4 **[V]**, LEGAL.md LEG-009). So the long warning shows **in the app, not on the lock screen**. The phone widget on the home screen may show the neutral line "Check your pace" **only if the CEO accepts that "daily on every surface" means in the app**. **Decision for the CEO.**

**W17c. Weekly check-in** (every 7 days of faster pace, before the new target shows; three taps; not stored beyond the result)
> **How has this week felt?**
> Are you more tired than usual? Dizzy or faint? Thinking about food or weight a lot of the time?
> [No, I feel fine] [Yes, one or more]
> If *Yes*: *We have moved you back to the recommended pace. If this keeps happening, please talk to a doctor.* [Support lines]

**W17d. Four-week expiry**
> **Your 4 weeks at the faster pace are over.** Go back to the recommended pace, or confirm again to continue. [Recommended pace] [Confirm again]

#### 2.6.4 Where the warning shows (summary)

| When | What | Where |
|---|---|---|
| On choosing | W16, blocking | Pace screen; Settings → Goal |
| Each setup step after | W17a banner | Every later setup screen and the result |
| Every day active | W17b daily card, then one-line | Diet app and Today widget (in-app) |
| Every week active | W17c check-in | Before the new weekly target |
| Week 4 and every 4 after | W17d | Diet Today |
| Whenever measured loss is above the cap | W7 plus automatic return | Diet Today |

#### 2.6.5 Eating-disorder safeguards that must go with the faster pace

1. **Safety screen first and enforced** (2.2): any box ticked, **no faster pace, no deficit target**, W6 shown.
2. **Never a default, never suggested.** The AI, coach, notifications, plan sheets and Pledge **cannot select, recommend, praise or lock in** the faster pace (Apple 1.4.5 **[V]**). The recommended pace is always the preselected choice.
3. **Equal weight to the safe choice** in layout: no countdown, no "reach your goal sooner" claim, no date saving shown in a way that sells speed. (The date-range line in the mockup may stay, but show it for both paces.)
4. **Automatic return** (2.6.2): when loss is too fast, when near the goal or the BMI line, on a "Yes" in the weekly check-in, and at expiry.
5. **One-tap exit** to the recommended pace on every screen that shows the pace. No confirmation, no "are you sure".
6. **No celebration of restriction**: no streaks, badges, "deficit achieved" messages, or leaderboards for the faster pace; no "good job for eating less". Wording stays neutral.
7. **Floor is never lowered for exercise**, and exercise calories are **not** shown as "earned" food. Watch combined signals: very low logging plus high training volume shows W7 and offers the recommended pace.
8. **Support always one tap away**: W6 with the person's country line on the pace screen, the daily card and the check-in.
9. **Gentle, not diagnostic.** The app never says "you may have an eating disorder". It describes what it saw ("your log looks low") and offers help (1.3 #6, #7).
10. **Least data.** Do not store check-in answers or the safety-screen answers; store only the pace, the dates it was active, and "check-in done" (health data under GDPR Art. 9 **[K]** and Washington **[V-sec]**). Keep out of analytics, logs and AI prompts.
11. **No under-18s** (section 6), **no marketing of the faster pace**, **no before/after images**, and **no AI coaching text about speed**.
12. **Clinician review before launch**: an eating-disorder clinician signs the wording of W16–W17 and the limits; a dietitian signs the numbers (section 8).
13. **Audit trail**: log (without personal content) the date the person confirmed W16, the app version and the text version, so we can show a regulator or insurer what the person saw **[K]**.
14. **Kill switch**: a server flag turns the faster pace off for everyone at once if a clinician, regulator, store or incident report asks.
15. **App Review and Play notes** describe these limits and safeguards (Apple 1.4, Google health claims **[V]**), and the Play store listing carries the "not a medical device" disclaimer.

#### 2.6.6 Open points for the CEO and the experts

- **At 1% of body weight the faster pace only differs from the recommended pace above about 80 kg** (2.6.2). Is that the intent? To give lighter people a faster option, the cap would have to exceed 1%, which I advise against.
- **BMI 25 and above only** (eligibility) is my addition and narrows the CEO's choice.
- **"Every day on every surface"**: lock screen and widgets cannot carry the long text (Apple 4.5.4).
- **Money or social stakes (Pledge)** must stay away from this setting.
- **Insurance and a product-liability read** by a lawyer before launch (section 8, new row).

---

## 3. Protein rule choices to offer

The Diet setup lets the person pick a protein rule. All values are grams of protein per kg of body weight per day. **Show the rule name, range and the one-line "who this is for"**, and default to the lowest rule that fits their training activity. Dietitian to confirm every number.

| Rule | Range | Who it fits | Source | Warning with it |
|---|---|---|---|---|
| **Baseline (RDA)** | **0.8** | Healthy adult, little exercise | The RDA of 0.8 g/kg/day for healthy adults **[V]** (quoted in the ISSN 2007 position stand) | *"0.8 g is the minimum to avoid shortfall in healthy adults. It is not a best amount if you train or are losing weight."* |
| **Active** | **1.2–1.6** | Regular exercise, general fitness, endurance, fat loss with training | ISSN: endurance athletes at the lower end of 1.4–2.0, earlier cited 1.0–1.6 g/kg **[V]**. Joint position of Academy of Nutrition and Dietetics, Dietitians of Canada and ACSM (2016): 1.2–2.0 for athletes **[K]** | *"A moderate setting. Fine for most healthy adults who train."* Short kidney line (W8 short form) |
| **Muscle gain** | **1.6–2.2** | Strength training, building muscle | ISSN: **1.4–2.0 g/kg/day for exercising individuals; 1.6–2.0 for strength and power** **[V]** (2007 stand; the 2017 update keeps 1.4–2.0 **[K]**). Meta-analysis (Morton et al. 2018, BJSM): extra benefit levels off around 1.6, upper confidence limit about 2.2 **[K]** | **W8 in full**, "I understand" tap required |
| **Custom** | 0.8–**2.2** hard cap | Person's or dietitian's own number | No source needed; we cap it | **W8 in full**. Above 2.2: not allowed. Below 0.8: not allowed |

Implementation notes:

- **The mockup's sample is 144 g at 80 kg = 1.8 g/kg**, which falls in the Muscle gain rule although the sample goal is "Lose". Either the default for a loss goal with training is 1.6–1.8 (then W8 must show on screen 6), or it is lowered to the Active band. Decide before B4 is built.
- **Which weight?** For people with a high body-fat share, g/kg on current weight inflates the target. Use goal weight or a cap (for example 2 g/kg of the BMI-25 weight) **[ESTIMATE]**; dietitian to decide.
- **Do not show the rule as a "should".** Show "choose one" and the note that it is general guidance.
- **Kidney reason for W8:** guidelines for people with kidney disease usually advise **lower** protein **[K]** (KDIGO), so a high default can harm that group. Not re-read now; ask the dietitian to cite the current guidance.
- **Older adults** may need more than the RDA (ESPEN suggests about 1.0–1.2 g/kg **[K]**); we do not target people over 65 with a deficit without W2. Fine to show the Active band.
- **Pregnancy and under 18** are excluded by the safety question (2.2), so no protein rule is shown to them.

---

## 4. Data consent and health-data rules per country

### 4.1 What our data is

| Data | Sensitivity (our view) |
|---|---|
| Weight, height, age, sex, body-fat, calorie and macro targets, diet and meal logs | **Health data** under GDPR, UK GDPR and the US state health laws. Treat all as health data (conservative). |
| Training logs, wearable and Apple Health data (steps, sleep, heart rate, workouts, weight) | Health data |
| Skin routines, medicated products, skin photos (face) | Health data; photos can be biometric if used to identify a person (we never do) |
| Cycle data (optional) | Health data; some US states name reproductive health data specially **[K]** |
| Safety-screen answers (W2: pregnancy, condition, eating disorder) | Health data; do not store (2.2) |
| Photos of meals | Personal data; may show people or places |
| Location (weather) | Personal data |
| Budget entries | Financial data, not health |

### 4.2 Rules by country

| Country | Law | What it means for us | Status |
|---|---|---|---|
| **EU** | **GDPR.** Health data is **special-category (Art. 9)**: processing is banned unless an exception applies. For us the exception is **explicit consent (Art. 9(2)(a))**: separate from Terms, specific per purpose, withdrawable as easily as given (Art. 7(3)). Also: lawful basis for each other use (Art. 6), privacy notice (Art. 13), rights to access, export, delete, correct, object (Arts. 15–21), **data protection impact assessment** for large-scale health data (Art. 35), **processor contracts** with Google, the AI provider and others (Art. 28), a lawful route for sending data to the US (Chapter V: adequacy such as the EU–US Data Privacy Framework, or standard contractual clauses), a breach notice to the regulator within 72 hours (Art. 33), and an **EU representative** if we have no EU base (Art. 27). | Build separate, unticked, per-purpose consent screens (health data; AI; Apple Health/wearable import; photos). Withdraw in one tap. Keep a consent log (what, when, version). Delete and export in the app. DPIA before launch. Register a representative. | **[K]** (articles from memory; check text) |
| **UK** | **UK GDPR + Data Protection Act 2018**, same shape as the EU. **ICO Children's Code** applies to services likely to be used by under 18s **[K]**. Representative in the UK if no UK base. ICO registration fee may apply **[K]**. | Same screens as the EU. Age gate (section 6) keeps us out of the Children's Code, if enforced. | **[K]** |
| **US (federal)** | **FTC Health Breach Notification Rule**: covers vendors of personal health records; an app that draws data from several sources (for example a fitness tracker) is likely covered. A "breach" includes **unauthorised disclosure**, such as sending health data to an ad platform without consent. Notify individuals within 60 days; the FTC at the same time if 500 or more people, otherwise by 60 days after year end; media if 500 or more in a state. Up to **$53,088 per violation**. | No tracking SDKs, no ad pixels, no health data in analytics. Breach plan with the 60-day clock. Not under HIPAA (we are not a covered entity **[K]**). | **[V]** |
| **US (states)** | **Washington My Health My Data Act** **[V-sec]**: a separate, prominently linked **consumer health data privacy policy**; consent to collect and to share; **separate signed authorisation to sell**; deletion including backups; enforced by the Attorney General **and by private lawsuits**; in force since 2024. Nevada and Connecticut have similar health-data rules **[K]**. **California CCPA/CPRA**: notice at collection, rights to know, delete, correct and **limit use of sensitive data**, no sale or sharing **[K]**. Other states' general privacy laws treat health data as sensitive and need opt-in consent **[K]**. | Publish a **separate "Consumer Health Data Privacy Policy"** page (Washington). Opt-in consent screen for health data. We never sell or share for ads, which removes the biggest obligations; say so. Deletion covers backups within the stated time (retention table). | **[V-sec]** WA; **[K]** others |
| **US children** | **COPPA** (under 13) **[K]**. State age-assurance laws for app stores: Texas SB2420 was **enjoined** (Dec 2025); Utah and Louisiana laws start in 2026 **[V]** (Apple developer news). | 18+ gate keeps us out of COPPA; use Apple's Declared Age Range API where offered **[V]**. | **[V]** / **[K]** |
| **Canada** | **PIPEDA** (federal) and provincial laws. Health information is sensitive: **express consent**, plain purposes, safeguards, breach reporting for "real risk of significant harm". **Quebec Law 25** adds a privacy impact assessment and stricter consent for sensitive data and transfers outside Quebec. **CASL** governs marketing email and push. | Same consent screens; add Quebec text in French (Quebec language law, Bill 96, applies to consumer contracts **[K]**). | **[K]** |
| **Australia** | **Privacy Act 1988** and the Australian Privacy Principles. Health information is **sensitive information**: consent needed. A small business under about A$3m turnover is usually exempt, **but not if it provides a health service or trades in personal information** **[K]**, so do not assume the exemption. Notifiable Data Breaches scheme. Reforms are changing the Act, including a children's privacy code due about end of 2026 **[K, unverified]**. | Consent, access, deletion, breach plan. Check exemption with counsel. | **[K]** |
| **India** | **DPDP Act 2023** and **DPDP Rules 2025** (finalised 13 Nov 2025). Rules on the Data Protection Board are in force; the main duties (notice and consent, breach, children) start **18 months after** finalisation, which I calculate as about **May 2027**, not stated by the source **[V-sec]**. Under the Act, **no verifiable parental consent route needed if nobody under 18 uses the app**; under-18 users need verifiable parental consent and no tracking or targeted ads **[K]**. The Act has **no separate special category for health data** **[K]**, but consent must be specific and withdrawable. Penalties are up to ₹250 crore **[K]**. Until then the older IT (SPDI) Rules 2011 may apply **[K]**. | Plan for DPDP-style consent and notice now (itemised, plain language, consent withdrawal as easy as giving it). **18+ gate removes the children rules.** Local-language notices are expected **[K]**. | **[V-sec]** timeline; rest **[K]** |

### 4.3 Consent screens we need (build in B4, B5, B6, B7)

Each is separate, off by default, and the app works if refused (Apple 5.1.2(i), 5.1.1(iv) **[V]**).

| # | Consent | Shown at | If refused |
|---|---|---|---|
| C1 | **Health data**: "We store your body measures, food, workouts and skin notes to run the app. We never sell them or use them for ads." (explicit consent for EU/UK; opt-in for US states) | Sign-up | Cannot create an account (health data is core); offer "try without account" local-only mode **[decision]** |
| C2 | **AI**: what is sent, to whom, not used to train, how to turn off | First AI use | Rules-based fallback |
| C3 | **Photos** of meals and skin: stored where, who sees them, deleted when | First photo | Type it in |
| C4 | **Apple Health / wearables**: which data types, read-only, when | Connect screen | Manual entry |
| C5 | **Notifications**: generic text only | First reminder | In-app only |
| C6 | **Location**: coarse, weather only | First use | Choose a city |
| C7 | **Cycle data** (if ever offered) | Opt-in screen | Hidden |
| C8 | **Marketing email** (separate; CASL, GDPR, UK PECR **[K]**) | Sign-up, unticked | No marketing |

### 4.4 Controls every country expects

In-app **export** (JSON/CSV) and **delete account** (Apple 5.1.1(v) **[V]**); a **retention table** (what is deleted at once; backups cleared within a fixed time, for example 35 days); a **privacy policy** that names every processor and what it receives (Firebase, AI provider, Open Food Facts, weather source); a **breach plan** (72 hours EU/UK, 60 days US HBNR); **no tracking** and no analytics SDK at launch; a **data-protection contact** address that is answered; and a **record of processing** (internal).

---

## 5. Subscription and auto-renewal rules

Our plan: paid bundle, sold on the web through a merchant of record, and in the iPhone and Android apps through store billing (PRODUCT.md and app-store-readiness §7). The store carries part of the duty when the store bills; **we** carry it for web sales and for the wording in our app. **How much of these duties Paddle (as merchant of record) takes on is unverified**: ask the lawyer and read Paddle's terms.

### 5.1 The rules we always follow (worldwide baseline)

1. **Price, period and renewal stated before payment, next to the buy button:** "{price} per {period}, renews automatically until you cancel. Cancel any time in {where}." Show the **total in the person's currency including tax** where required (EU, UK, Canada all-in price **[K]**, India).
2. **Express consent**: an unticked checkbox or an unmistakable button, never a pre-ticked box.
3. **Free trial**: say the length, the date billing starts, and the price after. Reminder before the trial ends.
4. **Cancel as easily as sign-up, in the same place** (in the app and on the web, no phone call, no chat, no "are you sure" maze, no email-only cancel).
5. **Confirmation email or in-app message** after sign-up, showing price, renewal and how to cancel; and after cancel, showing the end date.
6. **Renewal reminders**: yearly plans get a reminder 15–45 days before renewal (California **[V]**), and a reminder before each trial ends. Also a reminder for any price rise (7–30 days **[V]**).
7. **Refund and cancellation policy in plain words**, linked at checkout.
8. **Deleting an account must also stop the subscription** (web) or warn and link to the store's manage page (Apple/Google) **before** the final confirm (app-store-readiness §5).
9. **No dark patterns**: no hidden fees, confirm-shaming, countdown pressure, or hard-to-find cancel.

### 5.2 By country

| Country | Rule | What we do | Status |
|---|---|---|---|
| **US federal** | **ROSCA** requires clear disclosure of material terms before getting billing information, express informed consent, and a simple cancellation method **[K]**. The FTC's broader **"click-to-cancel" rule was vacated by the Eighth Circuit in July 2025**, but the FTC and state regulators still enforce under ROSCA and the FTC Act. | Follow 5.1; assume ROSCA applies. | ROSCA **[K]**; vacatur **[V-sec]** (titles of DLA Piper, WilmerHale, Cooley and others) |
| **US states** | **California ARL, amended 1 July 2025 [V]**: express consent; renewal notice 15–45 days before for plans of a year or more; trial-end notice 3–21 days before for trials over 31 days; price-change notice 7–30 days before; yearly reminder; cancel online if enrolled online, without obstruction. Many other states have similar laws (New York, Illinois, Colorado, Minnesota and others) **[K]**. | Build to California's stricter rules everywhere in the US. | **[V]** CA; **[K]** others |
| **EU** | **Consumer Rights Directive**: 14-day withdrawal right for distance contracts, with a **way to lose it for digital content or services you start straight away only if the person expressly agrees and acknowledges it** **[K]**. **Directive (EU) 2023/2673: a mandatory online "withdrawal function"** (a clear button, usable in a few clicks) for online distance contracts, applicable from **19 June 2026** **[V-sec]** (Osborne Clarke says it covers all distance contracts concluded through an online interface and sets no fixed wording; date from the directive's headline and law-firm titles, check). Germany has had a "Kündigungsbutton" (cancel button) rule since 2022 **[K]**. Price and renewal terms must be clear (Unfair Contract Terms, Price Indication, Omnibus) **[K]**. | Add the withdrawal button for EU buyers on the web; add an express "start now" acknowledgement; cancel button visible while signed in. | **[V-sec]** / **[K]** |
| **UK** | **Consumer Contracts Regulations 2013** (14-day cancellation, digital content waiver) **[K]**. The **DMCC Act subscription regime** (pre-contract info, reminders before trials and 12-month-plus contracts renew, 14-day cooling-off after renewal, easy exit) **has been delayed again to spring 2027** (Lewis Silkin, 2 April 2026) **[V-sec]**. CMA can already fine up to 10% of global turnover for consumer-law breaches (since April 2025) **[K]**. | Build to the 2027 rules now so we do not rebuild: reminders and a 14-day renewal refund path. | **[V-sec]** delay; rest **[K]** |
| **Canada** | Provincial consumer protection acts (Ontario Consumer Protection Act 2023, Quebec Consumer Protection Act and others) with cancel and disclosure duties **[K]**; Competition Act "drip pricing" rule: the advertised price must include mandatory fees **[K]**; Quebec requires French. | All-in price; same cancel rules. | **[K]** |
| **Australia** | **Australian Consumer Law**: consumer guarantees, unfair contract terms (now with large penalties), misleading pricing and conduct, **no waiver of refund rights for a major failure** **[K]**. A subscription-trap reform has been discussed **[K, unverified]**. | Clear terms; refund for faulty service. | **[K]** |
| **India** | **Consumer Protection Act 2019** and the **Guidelines for Prevention and Regulation of Dark Patterns, 2023**, which list "subscription trap" **[K]**. **RBI rules for recurring card payments**: first payment authenticated, a pre-debit notification before each charge, an easy way to cancel, extra authentication above a cap **[K]**. | Web and app billing through compliant gateways; reminder before each renewal. | **[K], unverified** |

### 5.3 Store billing

- **Apple 3.1.2:** subscription runs at least 7 days, works on all the person's devices, clearly states what the person gets for the price **[V]**. Trial and price wording must be accurate (2.3.2 **[V]**). Restore purchases and a Manage-subscription link are required **[V]**.
- **Google Play:** subscription terms must be disclosed and cancellation easy; a Play-hosted cancel path exists **[K, unverified]**. Check the Payments policy.
- **A person who bought on the web** must be able to sign in on the phone (3.1.3(b) **[V]**). In non-US storefronts, no link or price talk about buying on the web inside the iPhone app (3.1.1(a) **[V]**).
- **The same cancel steps text** is shown per source: web → in-app Cancel button; Apple → Settings → Apple ID → Subscriptions; Google → Play Store → Subscriptions.

---

## 6. Age gate

### 6.1 Age limits by place (why the number matters)

| Place | Rule | Status |
|---|---|---|
| EU | GDPR Art. 8: a child's consent for online services is valid from **16**, member states may lower it to **13** (Ireland 16, France 15, Spain 14, and so on) **[K]**. Health data of a child needs a parent's consent. | **[K]** |
| UK | Digital age of consent **13**; ICO Children's Code up to 18 **[K]** | **[K]** |
| US | **COPPA: under 13**. State laws on minors online exist (California Age-Appropriate Design Code was blocked in court **[K]**). | **[K]** |
| Canada | Not set by statute for consent; the regulators treat minors' consent as limited and ask for parental involvement for young children **[K]** | **[K]** |
| Australia | Under-16 social media minimum age applies to social media, not to health apps **[K]**. Privacy law reform adds a children's code **[K]** | **[K]** |
| India | DPDP Act: **a child is anyone under 18**; verifiable parental consent for under 18; no tracking or targeted ads to children **[K]** | **[K]** |
| Gemini terms | Users must be **18 or older** (LEGAL.md LEG-006) **[V]** (repo doc) | **[V]** |
| Apple | New age ratings: **4+, 9+, 13+, 16+, 18+** (from July 2025); developers answer new questions, including on health or wellness topics **[V-sec]**; Declared Age Range API for age signals **[V]** | **[V-sec]** |

### 6.2 Recommendation

**Set the minimum age at 18 for the whole app at launch.** Reasons: one number for all countries; avoids COPPA, the UK Children's Code duties, GDPR parental consent and the India under-18 rules; diet and calorie targets carry the most risk for teenagers (eating disorders); the AI provider requires adults. This **conflicts with PRODUCT.md's "16+ or 18+" proposal**: the owner must pick one number and use it in Terms, the store rating, the join rule for circles, and the gate. My recommendation is 18.

### 6.3 How the gate works

1. **First screen after the splash, before any data is collected:** a neutral date-of-birth picker ("When were you born?"), not a "Are you 18?" question that tells people what to answer.
2. If under 18: a kind stop screen, no account, nothing stored except a **device-local flag** that blocks retry on the same device for the session. Text: *"Home Hub is for adults (18 and over). Please talk to a parent, carer or doctor about food and exercise. If you are worried about eating or your body, here is free support."* + W6 for their country.
3. If 18 or older: store **age band only** (or the birth year the formula needs; the Diet formula uses age, so store the year of birth and recompute age yearly). Do not store the full date of birth unless needed.
4. **Prefilled age** (mockup shows "30 years, we filled in what we already know"): the age must still pass the gate before it is used; never trust a stale value.
5. Terms say 18+; if we learn that a user is under 18, **delete the account and data** and tell them.
6. App stores: set the rating from the questionnaire; use **Declared Age Range** (Apple) and Play's age signals where offered **[V]/[K]** and where a state law requires it (Utah, Louisiana from 2026; Texas paused **[V]**).
7. This is **age self-declaration, not verification**. That is usually accepted for a wellness app **[K]**, but some laws and regulators (UK Online Safety Act, certain US states) expect more for risky services. Ask the lawyer whether our diet content makes that apply.

---

## 7. Checklist mapped to screens and to build stages B4–B8

Stages from [PLAN.md](../PLAN.md) "Body slice": **B4** Diet onboarding and targets (mockup first, CEO OK); **B5** Diet engine, widget and sheets; **B6** Water engine and widget; **B7** Health import, entitlements, App Check; **B8** Body slice check (CEO OK). B1–B3 (shell, Training engine, Training widget) come before; the items for them are listed first so they are not forgotten.

| Item | Screen / place | Stage | Done when |
|---|---|---|---|
| Age gate (6.3) | First launch, before sign-up | **B1** (shell) | Under-18 sees stop screen; nothing stored; CEO fixes the age number first |
| W1 not medical advice checkbox, Terms and Privacy links | Sign-up | B1 | Checkbox required; links open real pages |
| C1 health-data consent; C8 marketing unticked | Sign-up | B1 | Separate from Terms; log stored with version |
| Settings → About, Help and safety (W6, W15), Delete account, Export | Settings | B1 | Every link live (Apple 5.1.1(v)) |
| W9 exercise warning (first run, per workout); auto-progression note | Training first run, workout start, progression card | **B3** | Shown once, then collapsed; text on card |
| Safety question (2.2) and W2 | **New "Before we start" screen before Diet screen 1** | **B4** | Mockup approved; ticking any box gives "tracking only" and no targets |
| Hard limits (2.3), W4, W5 with W6 link | Diet setup screens 2, 2b, 2c; Settings → Goal | **B4** | Golden tests: below-floor, too-fast, too-low-goal, underweight, "prefer not to say" |
| W3 "estimate" label and "How we worked it out" | Diet screen 6 result, Today widget, plan sheet | B4 | Label visible at body size; formula named (Apple 1.4.1 discloses method **[V]**) |
| Protein rule picker and W8 | Diet setup (new row on screen 5 or 6), Settings → Targets | **B4** | Rules in section 3; hard cap 2.2; "I understand" for high settings; mockup sample reconciled |
| Country setting for helplines | Diet screen 1 or Settings | B4 | Country chosen by the person, not guessed |
| Faster pace (2.6): hard caps, eligibility, expiry, auto-return; W16, W17a banner on every later setup step | Diet setup pace screen and every step after; Settings → Goal | **B4** | Golden tests: cap at 60/80/100/120 kg, floor wins, BMI under 25 refused, safety-screen refused, expiry, 2-week auto-return. Mockup update + CEO OK |
| Faster pace daily card W17b, weekly check-in W17c, expiry W17d, one-tap exit, kill switch | Diet Today, Today widget, adaptive update | **B5** | Card shows each day it is active (test with a clock); check-in "Yes" moves to recommended pace; flag disables the pace |
| W7 gentle check; weekly adjust limits | Diet Today; adaptive update | **B5** | Trigger tests; never crosses floor or pace; no shaming language |
| W11 AI label on every AI result; C2 AI consent | Diet "Ask AI", plan from pantry | B5 | Each AI result shows the label; refusal if medical |
| W12 photo estimate label; C3 photo consent | Photo log result | B5 | "Estimate" chip; no accuracy claim |
| Allergen note (not detected by AI) | Photo and plan screens | B5 | Line present |
| W14 water note and cap | Water setup, target edit | **B6** | Cap enforced; note shown |
| W13 health import; C4 consent; no alerts | Connect screen, Settings → Health data | **B7** | No clinical wording; purpose strings name each data type (app-store-readiness §8) |
| Entitlement and cancel text per source; renewal reminders; EU withdrawal function; California notices | Billing screen, emails, Settings → Subscription | **B7** | Source-aware text; test for each country; reminders scheduled |
| No tracking SDK; no health data in logs or analytics | Whole app | B7 | Scan of requests shows none |
| Retention table; export and delete tested end to end | Policy, Settings | B7 | Admin script proves nothing remains |
| Full copy audit: store text, website, push, support, AI prompt | All | **B8** | No disease word; no "clinical"; no accuracy figure; both owners read it |
| Accessibility: warnings readable, 4.5:1, 44 px targets | All warnings | B8 | Included in ui-check. **EAA and ADA: see 7.1** |
| Lawyer sign-off (section 8) | — | **Before any public launch** | Written advice filed (without personal data) |

### 7.1 Accessibility laws (they bind us when we sell)

| Law | Rule | Status |
|---|---|---|
| **EU European Accessibility Act**, applicable **28 June 2025** | Consumer e-commerce services and services delivered through apps must meet accessibility requirements (EN 301 549 / WCAG 2.1 AA is the working benchmark). **Microenterprises** (fewer than 10 staff and turnover or balance sheet at or under €2m) are exempt for services **[K]**. Non-EU sellers to EU consumers are in scope **[K]** | **[K]**; search results confirm the date, I did not read the text |
| **US ADA** | No app-specific statute; courts and the Department of Justice treat websites and apps as covered in many cases, and lawsuits are common **[K]**. The DOJ rule for state and local governments sets WCAG 2.1 AA, **not for private businesses** **[K]** | **[K]** |
| UK Equality Act 2010, Canada (Accessible Canada Act, AODA in Ontario), Australia (Disability Discrimination Act), India (Rights of Persons with Disabilities Act 2016) | General duty not to discriminate in services **[K]** | **[K]** |

Our own rules (readable text, 44 px targets, contrast, screen-reader names, no emoji icons) already point at WCAG 2.1 AA. Add Skin to the accessibility checks (skin-ten §6). Publish an accessibility statement and a contact route (required under the EAA **[K]**).

---

## 8. What needs a real lawyer before launch (and a rough cost)

**All costs are [ESTIMATE]: unverified guesses in USD for a small-firm or boutique rate; get written quotes.** They assume we hand over finished drafts (this page and the policies), which lowers the bill.

| # | Job | Why a lawyer, not us | Rough cost |
|---|---|---|---|
| 1 | **"Not a medical device" opinion**: US (FDA), EU (MDR Rule 11 and MDCG 2019-11), UK, Canada, Australia, India | One wrong claim can make us a device in a market; this is the main regulatory risk. Include a read of store text and AI prompts. | US + EU/UK: **$3,000–10,000**; each extra country (CA, AU, IN): **$1,000–3,000** |
| 2 | **Privacy policy, health-data policy (Washington MHMDA page), consent text, retention table, records of processing** | Must match the code exactly; wrong promises are an FTC risk | **$2,500–8,000** |
| 3 | **GDPR package**: lawful bases, Art. 9 consent design, **DPIA**, processor agreements (Google/Firebase, AI provider, Paddle), international transfers, EU and UK **representative** | Health data at scale triggers DPIA; a representative is a legal appointment | **$4,000–12,000** one-off, plus representative service **$500–3,000 a year** [ESTIMATE] |
| 4 | **Terms of Service and subscription terms** (auto-renew, refund, EU withdrawal waiver, India recurring payments, Quebec French) | Binding contract and local consumer law | **$2,000–6,000** |
| 5 | **Subscription flow review** against US states, EU 2023/2673, UK 2027, Canada, Australia, India (RBI) | Fines are per consumer | **$1,500–5,000** |
| 6 | **Indian counsel**: DPDP Rules, SPDI Rules, CDSCO, RBI | Local law | **$1,500–4,000** |
| 6a | **Faster-pace design review**: negligence and product-liability exposure, consumer-law limits on disclaimers (EU, UK, Australia), store-review risk, and the insurance wording | Personal-injury claims cannot be disclaimed away; this is the setting most likely to be blamed | **$1,500–4,000** |
| 7 | **Age gate and children's law check** (COPPA, UK Children's Code, India under-18, state age-assurance laws) | Self-declaration may not be enough for some places | **$1,000–3,000** |
| 8 | **Business entity and Apple/Google developer account as an organisation** (5.1.1(ix) for health fields; D-U-N-S number) | Needed for review; liability shield | **$500–2,500** formation plus fees, varies by state/country |
| 9 | **Trademarks, IP and third-party content** (LEG-001, LEG-002; Open Food Facts ODbL; fonts) | A takedown can remove the whole app | **$1,000–3,000**, or remove the content (free) |
| 10 | **Insurance**: tech errors and omissions, cyber | A health-data breach or an injury claim is the loss we cannot self-fund | **$1,500–6,000 a year** [ESTIMATE] |

**Non-lawyer experts we also need** (these are not legal costs but gate the warnings and limits): a **registered dietitian** to sign the floors, paces, protein rules and water cap (**$500–2,000**), a **dermatologist** to review the clash table and skin wording (**$500–2,000**), and an **eating-disorder clinician** to review W5–W7, W16–W17 and the safeguards (**$500–2,000**) **[ESTIMATE]**.

**Total for a first multi-country launch: roughly $20,000–60,000 plus about $3,000–9,000 a year ongoing [ESTIMATE].** A **US-only first launch with the lawyer limited to jobs 1, 2, 4, 5 and 10** might be **$8,000–25,000**. Launching in fewer countries is the cheapest way to cut cost. Order of countries by effort, lowest first: **US, Canada, Australia** (English, wellness-friendly), then **UK**, then **EU** (GDPR package, 27 languages), then **India** (rules in transition, local counsel).

**Triggers that need a lawyer at once (not later):** a regulator or store letter; a person reporting harm or an eating disorder linked to the app; a breach; any plan for **money stakes** (gambling and payments law) or **coach/trainer payments**; any plan to **share data with a partner company or sell**; any claim naming a disease; a plan to market to **under-18s**.

---

## 9. Sources checked and what I did not verify

**Read during this review (2026-12-16/17):**

- FDA general wellness: [Cooley, 20 Jan 2026](https://www.cooley.com/news/insight/2026/2026-01-20-fda-opens-aperture-for-wearables-in-latest-general-wellness-guidance) and [King & Spalding](https://www.kslaw.com/insights/articles/fda-updates-general-wellness-and-clinical-decision-support-guidance-documents) (secondary; the FDA text itself was not opened).
- FTC: [Complying with the FTC's Health Breach Notification Rule](https://www.ftc.gov/business-guidance/resources/complying-ftcs-health-breach-notification-rule-0).
- Health Canada: [SaMD definition and classification](https://www.canada.ca/en/health-canada/services/drugs-health-products/medical-devices/application-information/guidance-documents/software-medical-device-guidance-document.html).
- TGA: [General health or wellness software exclusion](https://www.tga.gov.au/resources/guidance/understanding-general-health-or-wellness-software-exclusion).
- Google Play: [Health apps policy](https://support.google.com/googleplay/android-developer/answer/13996367) (health claims must disclose purpose, basis, risks and disclaimers such as "consult a doctor").
- EU AI Act Art. 50 transparency: [Goodwin, Aug 2026](https://www.goodwinlaw.com/en/insights/publications/2026/08/alerts-technology-dpc-eu-ai-act-transparency-obligations-now-in-force) (in force since 2 Aug 2026; chatbots must say they are AI; legacy generative systems have until 2 Dec 2026 to mark output; fines up to €15m or 3%).
- Washington: [Attorney General page](https://atg.wa.gov/protecting-washingtonians-personal-health-data-and-privacy).
- California ARL: [Attorney General alert](https://oag.ca.gov/news/press-releases/attorney-general-bonta-issues-consumer-alert-california%E2%80%99s-automatic-renewal-law).
- UK subscriptions delay: [Lewis Silkin, 2 Apr 2026](https://www.lewissilkin.com/en/insights/2026/04/02/consumer-law-update-subscriptions-regime-delayed-again-to-spring-2027-102mops).
- EU withdrawal function: [Osborne Clarke, 30 Sep 2026](https://www.osborneclarke.com/insights/new-eu-rules-bring-mandatory-withdrawal-button-online-trade).
- India DPDP timeline: [IAPP](https://iapp.org/news/a/with-rules-finalized-india-s-dpdpa-takes-force).
- Helplines: [Alliance for Eating Disorders](https://allianceforeatingdisorders.com/helpline-acquisition/), [Beat](https://beateatingdisorders.org.uk/support-services/helplines), [NEDIC](https://nedic.ca/blog/what-can-the-helpline-do-for-me/), [Butterfly](https://butterfly.org.au/get-support/helpline-email/), [findahelpline India list](https://findahelpline.com/in/topics/eating-body-image).
- Apple Guidelines 1.4, 1.4.1, 1.4.5: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) (read to 5.1.4; no weight-loss or eating-disorder rule found in that part).
- Google Play health claims and "not a medical device" disclaimer: [Health apps policy](https://support.google.com/googleplay/android-developer/answer/13996823).
- Weekly pace: [Harvard Health, healthy rate of weight loss](https://content.health.harvard.edu/?p=47669) (teaser only); gallstone paper [title only, abstract not loaded](https://pubmed.ncbi.nlm.nih.gov/7847427/); diet-app calorie floors disputed by dietitians: [Yahoo/Business Insider report](https://www.yahoo.com/lifestyle/noom-recommends-people-stick-1-144459614.html) (title and snippet only).
- Protein: [ISSN 2007 position stand (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC2117006) (via a summary of its figures).
- Apple: [Texas age-requirements news, 23 Dec 2025](https://developer.apple.com/news/?id=8jzbigf4). Apple App Review Guidelines quotes come from [app-store-readiness.md](../product/app-store-readiness.md), where they were read on 2026-12-16/17.

**Not verified (do before launch):**

1. The **FDA guidance text** itself, and **FDA's stance on weight-management and diet apps** (the two summaries did not mention diet).
2. **EU MDR Rule 11** and **MDCG 2019-11** text; **MHRA** criteria (in a PDF I did not read); **CDSCO** (India) software rules.
3. **GDPR article numbers and the EU–US Data Privacy Framework status** for our processors; **EU AI Act** exact scope for our own AI features (deployer or provider role, and whether our generated text must be marked).
4. **ISSN 2017 update**, **Morton 2018**, **ACSM/AND/DC 2016**, **KDIGO** and **ESPEN** protein figures (named from memory).
5. **Calorie floors and pace limits** (common practice only) and the **water cap**: dietitian sign-off.
6. **Patch-test duration** wording: dermatologist sign-off.
7. **Eating-disorder lines for EU countries**, and India's official lines; **NEDA website status**.
8. **Subscription law outside California**: ROSCA text, other US states, Canada, Australia, and India (RBI and Dark Patterns Guidelines); EU **applicability date of 19 June 2026** and non-EU seller scope.
9. **Google Play Payments and Subscriptions policy** text.
10. **Age law details** (Texas, Utah, Louisiana; Australia; UK Online Safety Act reach).
11. **EAA scope and exemptions** (I tried; the page I fetched failed).
12. **What Paddle (merchant of record) takes on** for tax, withdrawal rights and cancel flow.
13. All **cost figures** in section 8.
14. **Faster pace (2.6):** CDC and NHS pace figures, the gallstone-risk limit, the lean-mass studies, WHO BMI 18.5, and the claim that **no country sets a maximum pace for an app** (I found none; I did not search each regulator). The calorie-tracking and eating-disorder research I searched for did not load (PubMed blocked); **I cite no study on app use and eating disorders**, and a clinician should supply one.
