#!/usr/bin/env python3
"""Build docs/features/home-map*.md: the home of every feature row in the new design.
Sources: docs/features/*.md (rows), design-system/core-jobs(-2).md, today-parity-1/2.md, features/home-map-placements.md,
architecture/14-app-mapping.md (section 14.2, encoded in OVERRIDES below), DECISIONS.md.
Rule: where no source says where a row lives, it is UNHOMED (never guessed).
Run: python3 tools/docs/build_home_map.py"""
import re, os, collections
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'docs')
D = os.path.normpath(D)
FILES = {'HUB':'hub','WID':'widgets','INT':'integrations','TRN':'training','DIET':'diet','TODO':'todo','CLK':'clock',
 'SCH':'schedule','CAL':'calendar','PLG':'pledge','SKN':'skin','CHR':'chores','GRO':'grocery','BUD':'budget','CHK':'checklist'}
NAMES = {'HUB':'Hub','WID':'Widgets','INT':'Integrations','TRN':'Training','DIET':'Diet','TODO':'To-Do','CLK':'Clock','SCH':'Schedule',
 'CAL':'Calendar','PLG':'Pledge','SKN':'Skin','CHR':'Chores','GRO':'Grocery','BUD':'Budget','CHK':'Checklists'}
OUT = [('hub',['HUB','INT']),('widgets',['WID']),('training',['TRN']),('diet',['DIET']),('todo',['TODO']),
 ('schedule-calendar',['SCH','CAL']),('grocery-budget',['GRO','BUD']),('skin-chores',['SKN','CHR']),
 ('pledge-clock-checklist',['PLG','CLK','CHK'])]
HOMES = ['Widget','Sheet','App','Automation','Engine-only','Retired','UNHOMED']

def cells(line):
    return [c.strip() for c in line.strip().strip('|').split('|')]
def clip(s, n):
    s = re.sub(r'\s+',' ',s.replace('|','/')).strip()
    return s if len(s) <= n else s[:n-1].rstrip()+'…'

# ---- 1. feature rows
rows = collections.OrderedDict()   # id -> dict
for p, f in FILES.items():
    sec = ''
    for line in open(f'{D}/features/{f}.md', encoding='utf-8'):
        if line.startswith('## '): sec = line[3:].strip()
        m = re.match(r'\| ((?:%s)-\d+) \|' % p, line)
        if m:
            c = cells(line); rows[c[0]] = dict(id=c[0], pre=p, feat=c[1], sec=sec)
byprefix = collections.defaultdict(list)
for i in rows: byprefix[rows[i]['pre']].append(int(i.split('-')[1]))

home = {}   # id -> (type, where, source)
def put(i, t, w, s, force=False):
    if i in rows and (force or i not in home): home[i] = (t, clip(w, 150), s)

def expand(text):
    """IDs in a cell: 'TRN-040…052', 'TRN-024, 034', 'SKN-062, 063'. '(WID)' marks a WID id mis-typed."""
    text = re.sub(r'\((WID)\)', r'@WID', text)
    out, pre = [], None
    for tok in re.split(r'[,;]', text):
        tok = tok.strip(); wid = '@WID' in tok; tok = tok.replace('@WID','').strip()
        m = re.match(r'(?:([A-Z]+)-)?(\d+)(?:\s*(?:…|\.\.\.|–|-)\s*(\d+))?$', tok)
        if not m: continue
        if m.group(1): pre = m.group(1)
        if wid: continue
        a = int(m.group(2)); b = int(m.group(3) or a)
        out += [f'{pre}-{n:03d}' for n in sorted(byprefix.get(pre, [])) if a <= n <= b]
    return out

# ---- 2. widget parity tables (WID rows)
for part in ('1','2'):
    src = f'today-parity-{part}'; sec = ''
    for line in open(f'{D}/design-system/{src}.md', encoding='utf-8'):
        if line.startswith('## '): sec = line[3:].strip()
        m = re.match(r'\| (WID-\d+) \|', line)
        if not m: continue
        c = cells(line); i, where, chg = c[0], c[2], c[3]
        wname = re.sub(r'^(Laptop widget|Phone widget): ', '', sec)
        wname = {'Laptop board: mechanics (Today page)':'Today board','Phone home: widget sizes and mechanics':'Phone Today'}.get(sec, wname)
        if chg.startswith('Retired'):
            put(i, 'UNHOMED', f'Parity table proposes retiring ({clip(chg,60)}); no DECISIONS.md entry', src)
        elif re.search(r'sheet', where, re.I):
            put(i, 'Sheet', f'{wname}: {where}', src)
        else:
            put(i, 'Widget', f'{wname}: {where}', src)

# ---- 3. core jobs
cj = collections.defaultdict(list)
for part, f in (('1','core-jobs'),('2','core-jobs-2')):
    src = f; widget = ''; mode = ''
    for line in open(f'{D}/design-system/{f}.md', encoding='utf-8'):
        m = re.match(r'## \d+\. (.+)', line)
        if m: widget = m.group(1).strip(); mode = ''; continue
        if line.startswith('Stays in the app'): mode = 'stay'; continue
        if line.startswith('Core jobs:'): mode = 'jobs'; continue
        if not line.startswith('|') or not widget: continue
        c = cells(line)
        if mode == 'jobs' and len(c) == 5 and c[0].isdigit():
            for i in expand(c[2]):
                if not i.startswith('WID'): cj[i].append(('job', widget, c[1], c[3], c[4], src))
        elif mode == 'stay' and len(c) == 3 and c[0] not in ('What',) and not c[0].startswith('---'):
            for i in expand(c[1]):
                if not i.startswith('WID'): cj[i].append(('stay', widget, c[0], '', c[2], src))
for i, lst in cj.items():
    jobs = [x for x in lst if x[0] == 'job']
    if jobs:
        k, w, job, now, how, s = jobs[0]
        t = 'Sheet' if re.search(r'\bsheet\b', how, re.I) else 'Widget'
        put(i, t, f'{w} widget: {how} [mockup: {now}]', s)
    else:
        k, w, what, _, why, s = lst[0]
        put(i, 'App', f'{w} app: {what} ({why})', s)

# ---- 4. architecture 14.2 and DECISIONS
A = 'architecture/14-app-mapping §14.2'
def setmany(ids, t, w, s=A, force=False):
    for i in expand(ids): put(i, t, w, s, force)
# decisions that need the owner (F-3): UNHOMED, never silently retired
setmany('DIET-107, INT-020', 'UNHOMED', 'Personal AI key goes away: a removal needing owner decision (OD-10, F-3); none logged', A, True)
put('HUB-071', 'UNHOMED', 'Voice AI key part is a removal needing owner decision (OD-10, F-3); voice itself goes to Command', A, True)
put('HUB-102', 'UNHOMED', 'GitHub app-list part is replaced by a static catalogue: a removal for the owner (F-3); none logged', A, True)
setmany('CLK-002, HUB-003, HUB-004, TRN-001, DIET-001, SKN-001, SCH-001, TODO-001, CAL-001, CHK-001, PLG-001, BUD-001, CHR-001',
        'Engine-only', 'Profile picker replaced by sign-in + Me/partner switch (Identity, Sharing)')
setmany('INT-061', 'Engine-only', 'Apps in a frame become router routes (UI shell)')
setmany('HUB-062…066, INT-062', 'Engine-only', 'Links rules become Automations rules (Automations)')
setmany('INT-019', 'Engine-only', 'Tick log becomes Tick feed from completion records (Tick)')
setmany('HUB-079…081, INT-002, INT-003, INT-018, INT-023', 'Engine-only', 'Water: one record a day (Body engine)')
setmany('HUB-070…074, INT-066', 'Engine-only', 'Voice input + rules grammar (Command engine)')
setmany('DIET-105, DIET-106', 'Engine-only', 'AI tasks diet.readLabel / diet.estimateFood (AI engine)')
setmany('HUB-077, HUB-078, INT-015', 'Engine-only', 'alarm.fired rings in open door; push when closed (Timers engine)')
setmany('HUB-017…024', 'Engine-only', 'Weather engine (Open-Meteo)')
setmany('HUB-044, INT-059', 'App', 'Settings > Appearance (design tokens, settings/appearance)')
setmany('HUB-095', 'Engine-only', 'nav.badge slot (Tasks and Chores counts, UI)')
setmany('HUB-099, INT-065', 'Engine-only', 'Data and Sync engines')
setmany('HUB-067, HUB-068', 'Engine-only', 'Doors and the service worker (install, offline)')
setmany('DIET-190', 'UNHOMED', 'Habits page never existed in repo; rebuild from owner description (T-001)', A, True)
setmany('PLG-040…059', 'Engine-only', "Goals' goal.proof slot filled by domain engines")
# Panchang features retired by the CEO (DECISIONS.md 2026-12-17: personal use, not in the public app)
for i in ('CAL-090','CAL-091','CAL-092','CAL-093'):
    put(i, 'Retired', 'Panchang (tithi, festivals, auspicious timing) retired from the public app: personal use (DECISIONS 2026-12-17)', 'DECISIONS.md', True)
# fake phone home screen: retired by owner (DECISIONS.md 'Today direction' 2026-12-14 and the Retire-the-fake-iPhone-home-screen entry)
for i, r in rows.items():
    if r['pre'] == 'HUB' and r['sec'].startswith('Phone home screen'):
        put(i, 'Retired', 'Fake iPhone home screen retired (DECISIONS: Today direction 2026-12-14); 14.2 still wants moved-to per row', 'DECISIONS.md')
# feature placements (product designer, 2026-12-17): homes for the UNHOMED rows outside HUB and INT.
# Read before 17 §5 so the automation map still wins for the rows it lists.
PL = 'features/home-map-placements'
sec = False
for line in open(f'{D}/features/home-map-placements.md', encoding='utf-8'):
    if line.startswith('## '): sec = line.startswith('## Placements')
    if not sec or not re.match(r'\| [A-Z]+-\d+ \|', line): continue
    c = cells(line)
    if len(c) >= 7 and c[2] in HOMES:
        w = c[3] + (f' [taps {c[4]}]' if c[4] not in ('-', '') else '') + (f' [CEO? {c[6]}]' if c[6] else '')
        put(c[0], c[2], w, PL, True)
# architecture 17 (automation map, T-015): its "Homes for the home map" table places INT and HUB rows
# (automations, engine behaviour or a screen) and applies the CEO decisions of 2026-12-16. Listed rows win.
AUT = 'architecture/17-automations-2 §5'
sec = False
for line in open(f'{D}/architecture/17-automations-2.md', encoding='utf-8'):
    if line.startswith('## '): sec = line.startswith('## 5. Homes')
    if not sec or not line.startswith('| '): continue
    c = cells(line)
    if len(c) == 3 and c[1] in HOMES: setmany(c[0], c[1], c[2], AUT, True)
for i, r in rows.items():
    if i not in home:
        put(i, 'UNHOMED', 'No source names a home for this row yet', '-')

# ---- 5. write
def table(pre):
    L = [f'| ID | Feature | Home | Where | Source |', '|---|---|---|---|---|']
    for i, r in rows.items():
        if r['pre'] != pre: continue
        t, w, s = home[i]
        L.append(f"| {i} | {clip(r['feat'],72)} | {t} | {w} | {s} |")
    return L
def counts(pres):
    c = collections.Counter(home[i][0] for i, r in rows.items() if r['pre'] in pres); return c
HDR = ('Generated by `tools/docs/build_home_map.py`; do not edit by hand. Home types: Widget, Sheet, App, Automation, Engine-only, Retired, UNHOMED. '
       'Totals: [home-map.md](home-map.md); UNHOMED list: [home-map-unhomed.md](home-map-unhomed.md).\n')
for name, pres in OUT:
    L = [f'# Feature home map: {", ".join(NAMES[p] for p in pres)}', '', HDR]
    for p in pres:
        L += [f'## {NAMES[p]} ({p}, {sum(1 for r in rows.values() if r["pre"]==p)} rows)', ''] + table(p) + ['']
    open(f'{D}/features/home-map-{name}.md','w',encoding='utf-8').write('\n'.join(L))

tot = collections.Counter(h[0] for h in home.values())
L = ['# Feature home map: totals', '', HDR,
 'Where each of the 1,226 feature rows lives in the new design (rule P-1: never lose a feature). "Where" is taken from '
 '[core-jobs](../design-system/core-jobs.md) / [-2](../design-system/core-jobs-2.md), the [Today parity tables](../design-system/today-parity-1.md), '
 '[architecture 14.2](../architecture/14-app-mapping.md), the [placements table](home-map-placements.md) and the [automation map 17 §5](../architecture/17-automations-2.md). Anything those pages do not place is UNHOMED, not guessed. '
 '"[mockup: Yes/Missing/Sheet designed]" is the core-jobs mark, i.e. whether the design is drawn yet.', '',
 '## Files', '']
for name, pres in OUT: L.append(f'- [home-map-{name}.md](home-map-{name}.md): {", ".join(pres)}')
L += ['', '## Totals per app', '', '| App | Rows | ' + ' | '.join(HOMES) + ' |', '|---|---|' + '---|'*len(HOMES)]
for p in FILES:
    c = counts([p]); L.append(f'| {NAMES[p]} ({p}) | {sum(c.values())} | ' + ' | '.join(str(c[h]) for h in HOMES) + ' |')
L.append(f'| **All** | **{len(rows)}** | ' + ' | '.join(f'**{tot[h]}**' for h in HOMES) + ' |')
L += ['', '## Totals per home type', '', '| Home | Rows |', '|---|---|'] + [f'| {h} | {tot[h]} |' for h in HOMES]
L += ['', '## Notes', '',
 '- Widget vs Sheet is read from the source text (the word "sheet"). Rows whose core job is marked Missing have a planned home that is not drawn yet.',
 '- A core-jobs ID range expands to the rows that exist inside it; gaps in numbering are not rows.',
 '- Core-jobs cites a few ids that look mistyped (e.g. "TRN-049 (WID)"); those are ignored, not mapped.',
 '- Retired = rows DECISIONS.md retires: the fake iPhone home screen (2026-12-14) and, through 17 §5, the Classic look switch and phone-home settings. Parity-table "Retired" proposals without a DECISIONS entry are UNHOMED here.',
 '- Automation = the row is carried by an automation in the catalogue (architecture/17-automations-2.md), shown in Settings > Automations.',
 '- Checklists (CHK): retired by the CEO (DECISIONS 2026-12-16); its jobs live in Notes and lists, placed row by row in home-map-placements.md.',
 '- Placements rows carry their tap count from Today and any open CEO question ("[CEO? ...]").', '']
def listing(h):
    R = [f'# Feature home map: all {h} rows', '', HDR]
    for p in FILES:
        ids = [i for i, r in rows.items() if r['pre'] == p and home[i][0] == h]
        if ids:
            R += [f'## {NAMES[p]}: {len(ids)}', '', '| ID | Feature | Why |', '|---|---|---|']
            R += [f"| {i} | {clip(rows[i]['feat'],70)} | {home[i][1]} |" for i in ids] + ['']
    return R
open(f'{D}/features/home-map-unhomed.md','w',encoding='utf-8').write('\n'.join(listing('UNHOMED')))
L += ['## Retired rows', '', 'Full list: ' + str(tot['Retired']) + ' rows.', '']
L += listing('Retired')[4:]
L += ['', '## UNHOMED rows', '', f'{tot["UNHOMED"]} rows. The full list is in [home-map-unhomed.md](home-map-unhomed.md) (kept separate for the 400-line limit).', '']
open(f'{D}/features/home-map.md','w',encoding='utf-8').write('\n'.join(L))
print(len(rows), dict(tot))
for p in FILES: print(p, dict(counts([p])))
