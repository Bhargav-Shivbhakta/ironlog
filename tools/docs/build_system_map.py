#!/usr/bin/env python3
"""Builds docs/system-map/ from the code, so nothing is missed by hand.

Run from the repo root:  python3 tools/docs/build_system_map.py
Re-run after every change; the pages it writes are fully generated (do not edit them by hand).
For each app it lists: screens/tabs, every control in the HTML (grouped under its section heading),
every JavaScript function, every Firestore store it reads or writes, links and messages to other parts,
browser storage keys, notifications and outside services. It also writes the cross-app matrix.
"""
import os, re, html, json, datetime, collections

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'docs', 'system-map')

# name, main page, extra scripts that belong to it, its own Firestore store (for bare doc('x') helpers)
APPS = [
  ('hub',       'Hub (Today, Planner, Health, Home, Insights, Settings)', 'index.html',
     ['assets/app.js', 'assets/phone-home.js', 'assets/laptop-look.js', 'assets/laptop-widgets.js', 'assets/todo-widget.js',
      'assets/calendar-widget.js', 'assets/budget-widget.js', 'assets/grocery-widget.js', 'assets/pledge-widget.js',
      'assets/widget-settings-extra.js', 'assets/banners.js', 'assets/voice.js', 'assets/ticklog.js', 'assets/motion.js',
      'assets/waterpantry.js', 'assets/fscache.js'], 'hub'),
  ('training',  'Training', 'gym/index.html', ['gym/gym-v2.js'], 'training'),
  ('diet',      'Diet', 'apps/diet.html', ['apps/diet-v2.js'], 'diet'),
  ('todo',      'To-Do', 'apps/todo.html', ['apps/todo-v2.js'], 'todo'),
  ('clock',     'Clock', 'apps/clock.html', ['apps/clock-v2.js'], 'clock'),
  ('schedule',  'Schedule', 'apps/schedule.html', [], 'schedule'),
  ('calendar',  'Calendar', 'apps/calendar.html', [], 'calendar'),
  ('pledge',    'Pledge', 'apps/pledge.html', [], 'pledge'),
  ('skin',      'Skin', 'apps/skin.html', [], 'skin'),
  ('chores',    'Chores', 'apps/chores.html', [], 'chores'),
  ('grocery',   'Grocery', 'apps/grocery.html', [], 'grocery'),
  ('budget',    'Budget', 'apps/budget.html', [], 'budget'),
  ('checklist', 'Checklists', 'apps/checklist.html', [], 'checklist'),
]
CORES = ['assets/diet-core.js', 'assets/todo-core.js', 'assets/calendar-core.js', 'assets/skin-core.js',
         'assets/notes-core.js', 'assets/schedcats.js', 'assets/bhargav-plan.js', 'assets/skin-plan.js', 'assets/theme.js']

STORE_NAMES = collections.OrderedDict([
  ('hub', 'Hub layout and settings (apps/hub, hub-profiles)'),
  ('training', 'Training (profiles, workoutLogs, cardioLogs, dailyLogs, meta)'),
  ('diet', 'Diet state (apps/nourish-diet-v2)'),
  ('grocery', 'Grocery (apps/grocery-v4)'),
  ('chores', 'Chores (apps/chores)'),
  ('schedule', 'Schedule (schedule-profiles)'),
  ('todo', 'To-Do (todo-profiles, todo-shared)'),
  ('skin', 'Skin (skin-profiles)'),
  ('clock', 'Clock (clock-profiles)'),
  ('calendar', 'Calendar (apps/calendar)'),
  ('budget', 'Budget (budget-profiles, budget-shared)'),
  ('pledge', 'Pledge (apps/pledge-v3)'),
  ('checklist', 'Checklists (apps/checklist)'),
  ('water', 'Water (hub-profiles/…/water)'),
  ('ticklog', 'Tick log (hub-profiles/…/tickLog, overallLog)'),
])

def classify(chain, own):
    c = chain
    if 'nourish-diet' in c: return 'diet'
    if 'grocery-v4' in c: return 'grocery'
    if 'pledge-v3' in c: return 'pledge'
    if "'checklist'" in c: return 'checklist'
    if "apps').doc('calendar'" in c or "'calendar'" in c and 'apps' in c: return 'calendar'
    if "'chores'" in c and 'apps' in c: return 'chores'
    if 'schedule-profiles' in c: return 'schedule'
    if 'todo-profiles' in c or 'todo-shared' in c: return 'todo'
    if 'skin-profiles' in c: return 'skin'
    if 'clock-profiles' in c: return 'clock'
    if 'budget-profiles' in c or 'budget-shared' in c: return 'budget'
    if "'water'" in c: return 'water'
    if 'tickLog' in c or 'overallLog' in c: return 'ticklog'
    if 'hub-profiles' in c or "doc('hub')" in c or 'hubRef(' in c: return 'hub'
    if re.search(r"workoutLogs|cardioLogs|dailyLogs|collection\('profiles'\)|collection\('meta'\)", c): return 'training'
    m = re.search(r"profileRef\('([\w-]+)'", c)
    if m:
        g = m.group(1).split('-')[0]
        return {'hub': 'hub', 'schedule': 'schedule', 'todo': 'todo', 'skin': 'skin', 'clock': 'clock', 'budget': 'budget'}.get(g, own)
    if re.search(r"(^|[^.\w])doc\('", c) or 'stateRef' in c or 'dataRef' in c: return own
    return None

OPS = {'get': 'R', 'onSnapshot': 'R', 'set': 'W', 'update': 'W', 'delete': 'W', 'add': 'W', 'commit': 'W'}

def helpers(src):
    """Small functions and variables that return a Firestore reference, e.g. profileDoc(p,k) -> its path text."""
    h = {}
    pats = [r"function\s+(\w+)\s*\([^)]*\)\s*\{\s*return\s+([^;}]+)",
            r"(\w+)\s*=\s*function\s*\([^)]*\)\s*\{\s*return\s+([^;}]+)",
            r"(\w+)\s*=\s*\([^)]*\)\s*=>\s*\(?\s*([^;]{0,400})",
            r"(?:const|let|var)?\s*\b(\w+)\s*=\s*((?:db|firebase\.firestore\(\))\.collection[^;]+)"]
    for pat in pats:
        for m in re.finditer(pat, src, re.S):
            body = m.group(2)
            if 'collection(' in body or 'doc(' in body: h[m.group(1)] = body[:400]
    for _ in range(2):   # helpers built on other helpers, and variables holding a helper's result
        for m in re.finditer(r"(?:const|let|var)\s+(\w+)\s*=\s*(\w+)\(([^;]{0,120})\)", src):
            if m.group(2) in h and m.group(1) not in h: h[m.group(1)] = h[m.group(2)] + ' ' + m.group(3)
    return h

def expand(chain, h):
    for _ in range(3):
        for name, body in h.items():
            if re.search(r'\b' + re.escape(name) + r'\b', chain) and body not in chain: chain = chain + ' ' + body
    return chain

FN_RE = re.compile(r"function\s+([A-Za-z_$][\w$]*)\s*\(|([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:function\s*\(|\([^)]{0,80}\)\s*=>)|\n\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]{0,60}\)\s*\{")
def enclosing(src, pos):
    best = None
    for m in FN_RE.finditer(src, max(0, pos - 8000), pos):
        n = m.group(1) or m.group(2) or m.group(3)
        if n not in KW: best = n
    return best or '(top level)'
KW = {'if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'else', 'do', 'with', 'try', 'then', 'forEach', 'map', 'filter', 'async', 'await', 'new', 'typeof'}

VIA = collections.defaultdict(lambda: collections.defaultdict(set))   # VIA[app][store] -> {function (R/W)}

def firestore_ops(src, own, app=None):
    res = collections.defaultdict(set)
    h = helpers(src)
    def note(k, op, pos):
        res[k].add(op)
        if app: VIA[app][k].add(enclosing(src, pos) + ' ' + op)
    for m in re.finditer(r"\.(get|onSnapshot|set|update|delete|add)\(", src):
        before = src[max(0, m.start() - 260):m.start()]
        cut = max(before.rfind(';'), before.rfind('{'), before.rfind('}'))
        chain = expand(before[cut + 1:], h)
        if not re.search(r"collection\(|doc\(|Ref\(", chain): continue
        if m.group(1) in ('get', 'set', 'delete', 'add') and re.search(r"(Map|Set|localStorage|params|searchParams|headers|cache|seen|\bm\b|\bS\b)\s*$", chain): continue
        k = classify(chain, own)
        if k: note(k, OPS[m.group(1)], m.start())
    # transactions and batches take the reference as their first argument: tx.set(ref, data), batch.update(ref, …)
    for m in re.finditer(r"\b(tx|t|trans\w*|batch|b|wb)\.(get|set|update|delete)\(\s*([^,;]{0,200})", src):
        k = classify(expand(m.group(3), h), own)
        if k: note(k, 'R' if m.group(2) == 'get' else 'W', m.start())
    # reads and writes through small wrapper functions, e.g. readJson(ref, def) / writeJson(ref, data)
    for m in re.finditer(r"\b(read\w*|get\w*Json|load\w*Doc|write\w*|save\w*Doc|put\w*)\(\s*([^;]{0,300})", src):
        arg = m.group(2)
        if not re.search(r"collection\(|doc\(|Ref\(|Doc\(", arg[:200]): continue
        k = classify(expand(arg[:300], h), own)
        if k: note(k, 'R' if m.group(1).lower().startswith(('read', 'get', 'load')) else 'W', m.start())
    return res

def classify_path(p):
    """Runtime trace path, e.g. users/{uid}/apps/nourish-diet-v2/data/state."""
    seg = p.split('/')
    if 'nourish-diet-v2' in seg: return 'diet'
    if 'grocery-v4' in seg: return 'grocery'
    if 'pledge-v3' in seg: return 'pledge'
    if len(seg) > 3 and seg[2] == 'apps': return {'chores': 'chores', 'calendar': 'calendar', 'checklist': 'checklist', 'hub': 'hub'}.get(seg[3])
    g = seg[2] if len(seg) > 2 else ''
    if g == 'hub-profiles':
        if 'water' in seg: return 'water'
        if 'tickLog' in seg or 'overallLog' in seg: return 'ticklog'
        return 'hub'
    return {'profiles': 'training', 'schedule-profiles': 'schedule', 'todo-profiles': 'todo', 'todo-shared': 'todo',
            'skin-profiles': 'skin', 'clock-profiles': 'clock', 'budget-profiles': 'budget', 'budget-shared': 'budget'}.get(g)

def load_trace():
    f = os.path.join(ROOT, 'tools', 'docs', 'firestore-trace.json')
    if not os.path.exists(f): return {}
    t = json.load(open(f)); res = {}
    for app, lines in t.items():
        d = collections.defaultdict(set); paths = collections.defaultdict(set)
        for ln in lines:
            op, _, path = ln.partition(' ')
            k = classify_path(path)
            if k: d[k].add(op); paths[k].add(re.sub(r'/(Bhargav|Anusha|bhargav|anusha)(/|$)', r'/{P}\2', path))
        res[app] = (d, paths)
    return res

def text(s): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()

def controls(src):
    """Controls in the static HTML, grouped under the nearest heading."""
    body = re.sub(r'<script.*?</script>|<style.*?</style>', '', src, flags=re.S | re.I)
    out, cur = collections.OrderedDict(), 'Top of page'
    for m in re.finditer(r'<(h[1-4])[^>]*>(.*?)</\1>|<(button|select|textarea|a)\b([^>]*)>(.*?)</\3>|<(input)\b([^>]*)/?>', body, re.S | re.I):
        if m.group(1):
            t = text(m.group(2))
            if t: cur = t[:70]
            continue
        tag = (m.group(3) or m.group(6)).lower(); attrs = m.group(4) or m.group(7) or ''; inner = m.group(5) or ''
        a = dict((k.lower(), v) for k, v in re.findall(r'([\w-]+)="([^"]*)"', attrs))
        if tag == 'input' and a.get('type') == 'hidden': continue
        if tag == 'a' and not a.get('href', '').strip('#') and 'onclick' not in a: continue
        label = text(inner) if tag in ('button', 'a') else ''
        if tag == 'select':
            opts = [text(o) for o in re.findall(r'<option[^>]*>(.*?)</option>', inner, re.S)]
            label = 'choices: ' + ', '.join(o for o in opts[:8] if o) + (' …' if len(opts) > 8 else '')
        label = label or a.get('aria-label') or a.get('placeholder') or a.get('title') or a.get('value') or ''
        kind = {'a': 'link', 'button': 'button', 'select': 'dropdown', 'textarea': 'text box'}.get(tag) or ('input ' + a.get('type', 'text'))
        act = a.get('onclick') or a.get('onchange') or a.get('oninput') or (('→ ' + a['href']) if tag == 'a' else '')
        out.setdefault(cur, []).append((kind, label[:80], a.get('id', ''), act[:90]))
    return out

def functions(src):
    names = re.findall(r"(?:^|[\s;}])function\s+([A-Za-z_$][\w$]*)\s*\(", src)
    names += re.findall(r"(?:^|[\s;}])([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?function\s*\(", src)
    names += re.findall(r"(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\([^)]{0,80}\)\s*=>", src)
    return sorted(set(n for n in names if len(n) > 2), key=str.lower)

def views(src):
    v = re.findall(r'<section[^>]*\bid="([\w-]+)"', src)
    tabs = [text(t) for t in re.findall(r'<button[^>]*data-(?:page|view|tab)="[^"]+"[^>]*>(.*?)</button>', src, re.S)]
    return v, list(dict.fromkeys(t for t in tabs if t))

def links(src):
    hrefs = set(re.findall(r"""['"]((?:\.\./)?(?:apps/[\w-]+\.html|gym/index\.html|index\.html|[\w-]+\.html))(?:\?[^'"]*)?['"]""", src))
    return sorted(h for h in hrefs)

def storage_keys(src):
    ks = set(re.findall(r"localStorage\.(?:getItem|setItem|removeItem)\(\s*['\"`]([^'\"`]+)['\"`]", src))
    ks |= set(re.findall(r"(?:KEY|_KEY|Key)\s*=\s*['\"]([\w:.-]+)['\"]", src))
    return sorted(ks)

def services(src):
    urls = set(re.findall(r"https://([a-z0-9.-]+\.(?:com|org|net|io|dev|app))", src))
    return sorted(u for u in urls if not re.search(r'gstatic|googleapis\.com/css|fonts\.|w3\.org|unpkg|cdnjs|jsdelivr', u))

def messages(src):
    return sorted(set(re.findall(r"type\s*:\s*'(hub-[\w-]+)'", src)) | set(re.findall(r"type===\s*'(hub-[\w-]+)'", src)))

def flags(src):
    f = []
    if 'Notification' in src: f.append('browser notifications')
    if 'navigator.vibrate' in src: f.append('vibration')
    if 'SpeechRecognition' in src or 'webkitSpeech' in src: f.append('voice input')
    if 'getUserMedia' in src or 'capture="environment"' in src: f.append('camera')
    if 'geolocation' in src: f.append('location')
    if "type=\"file\"" in src or "type='file'" in src: f.append('file import')
    if 'Blob(' in src and 'download' in src: f.append('file export/download')
    return f

def md_escape(s): return s.replace('|', '\\|').replace('\n', ' ')

def main():
    global TRACE
    TRACE = load_trace()
    os.makedirs(OUT, exist_ok=True)
    matrix, summary = {}, []
    for key, name, page, extra, own in APPS:
        files = [page] + [e for e in extra if os.path.exists(os.path.join(ROOT, e))]
        srcs = {f: open(os.path.join(ROOT, f), encoding='utf8', errors='ignore').read() for f in files}
        allsrc = '\n'.join(srcs.values())
        ops = firestore_ops(allsrc, own, key)
        tr, tpaths = TRACE.get(key, ({}, {}))
        for k2, acc in tr.items(): ops[k2] = set(ops.get(k2, set())) | acc
        matrix[key] = ops
        v, tabs = views(srcs[page]); ctl = controls(srcs[page]); fn = functions(allsrc)
        ln = [l for l in links(allsrc) if not l.endswith(os.path.basename(page)) or key == 'hub']
        missing = [s for s in re.findall(r'<script[^>]*src="([^"?]+)', srcs[page]) if not s.startswith('http')
                   and not os.path.exists(os.path.normpath(os.path.join(ROOT, os.path.dirname(page), s)))]
        nctl = sum(len(x) for x in ctl.values())
        summary.append((key, name, page, len(tabs) or len(v), nctl, len(fn), ops, missing))
        L = [f'# {name}', '', f'_Generated by `tools/docs/build_system_map.py` on {datetime.date.today()}. Do not edit by hand._', '',
             '| | |', '|---|---|', f'| Main file | `{page}` |', f'| Other files | {", ".join("`"+e+"`" for e in files[1:]) or "none"} |',
             f'| Size | {sum(len(s) for s in srcs.values())//1024} KB |',
             f'| Controls in the page | {nctl} (more are built by script; see the functions) |', f'| Functions | {len(fn)} |']
        if missing: L.append(f'| ⚠ Missing files | {", ".join("`"+m+"`" for m in missing)} (loaded by the page, not in the repo) |')
        L += ['', '## Screens and tabs', '']
        if tabs: L.append('Tabs: ' + ' · '.join(tabs))
        if v: L.append('\nSections (by id): ' + ', '.join(f'`{x}`' for x in v))
        if not tabs and not v: L.append('Single screen; parts are built by script.')
        L += ['', '## Data it reads and writes', '', '| Store | Access |', '|---|---|']
        for s, acc in sorted(ops.items(), key=lambda x: list(STORE_NAMES).index(x[0]) if x[0] in STORE_NAMES else 99):
            L.append(f'| {STORE_NAMES.get(s, s)} | {"read + write" if acc == {"R","W"} else ("read" if acc == {"R"} else "write")} |')
        if not ops: L.append('| none found | |')
        L += ['', 'Where in the code (the function that reads or writes each store):', '']
        for k2 in sorted(VIA[key], key=lambda x: list(STORE_NAMES).index(x) if x in STORE_NAMES else 99):
            fns = sorted(VIA[key][k2]); L.append(f'- **{STORE_NAMES.get(k2, k2)}**: ' + ', '.join(f'`{f}`' for f in fns[:40]) + (' …' if len(fns) > 40 else ''))
        if tpaths:
            L += ['', 'Exact paths seen when the app was opened and its tabs clicked (test run, `{P}` = profile):', '']
            for k2 in sorted(tpaths): L += [f'- `{x}`' for x in sorted(tpaths[k2])[:40]]
        L += ['', '## Talks to', '']
        L.append('- **Opens / links to:** ' + (', '.join(f'`{x}`' for x in ln) or 'none'))
        msg = messages(allsrc)
        L.append('- **Hub messages:** ' + (', '.join(f'`{m}`' for m in msg) or 'none'))
        L.append('- **Browser storage keys:** ' + (', '.join(f'`{k}`' for k in storage_keys(allsrc)) or 'none'))
        L.append('- **Outside services:** ' + (', '.join(services(allsrc)) or 'none'))
        L.append('- **Device features:** ' + (', '.join(flags(allsrc)) or 'none'))
        L += ['', '## Every control in the page', '', 'Grouped under the section heading they sit in. "Action" is the handler or link target.', '']
        for sec, items in ctl.items():
            L += [f'### {md_escape(sec)}', '', '| Type | Label | id | Action |', '|---|---|---|---|']
            for k2, lab, i, act in items: L.append(f'| {k2} | {md_escape(lab)} | {("`"+i+"`") if i else ""} | {("`"+md_escape(act)+"`") if act else ""} |')
            L.append('')
        L += ['## Every function', '', 'Names of every JavaScript function in the app and its v2 layer (search this page for a feature word: save, log, render, open…).', '']
        cols = 4; rows = [fn[i:i + cols] for i in range(0, len(fn), cols)]
        L += ['| | | | |', '|---|---|---|---|'] + ['| ' + ' | '.join([f'`{x}`' for x in r] + [''] * (cols - len(r))) + ' |' for r in rows]
        open(os.path.join(OUT, key + '.md'), 'w').write('\n'.join(L) + '\n')

    # shared cores
    L = ['# Shared code', '', f'_Generated on {datetime.date.today()}._', '', 'Logic shared between apps and Hub widgets.', '']
    for f in CORES:
        p = os.path.join(ROOT, f)
        if not os.path.exists(p): continue
        s = open(p, encoding='utf8').read(); fn = functions(s)
        exp = sorted(set(re.findall(r"\bC\.([A-Za-z_]\w*)\s*=", s)))
        users = [a[1] for a in APPS if os.path.basename(f) in open(os.path.join(ROOT, a[2]), encoding='utf8', errors='ignore').read()]
        L += [f'## `{f}`', '', f'- Size: {len(s)//1024} KB', f'- Loaded by: {", ".join(users) or "the Hub only"}']
        if exp: L.append('- Exposed functions: ' + ', '.join(f'`{e}`' for e in exp))
        elif fn: L.append('- Functions: ' + ', '.join(f'`{e}`' for e in fn[:80]))
        L.append('')
    open(os.path.join(OUT, 'shared-code.md'), 'w').write('\n'.join(L) + '\n')

    # matrix
    keys = list(STORE_NAMES)
    L = ['# Integration matrix', '', f'_Generated on {datetime.date.today()}._', '',
         'Which app reads (R) or writes (W) which data store. A store used by several apps is a link between them:',
         'a change in one shows up in the others.', '', '| App | ' + ' | '.join(k for k in keys) + ' |', '|---|' + '---|' * len(keys)]
    for key, name, *_ in APPS:
        ops = matrix[key]
        L.append(f'| [{name.split(" (")[0]}]({key}.md) | ' + ' | '.join(''.join(sorted(ops.get(k, set()))) for k in keys) + ' |')
    # diagram of every cross-app link (arrow = "uses data of"; theme reads from the Hub left out to keep it readable)
    short = {a[0]: a[1].split(' (')[0] for a in APPS}
    store_owner = {a[4]: a[0] for a in APPS}; store_owner.update({'water': 'hub', 'ticklog': 'hub'})
    L += ['', '## Diagram: who uses whose data', '', 'Arrow from A to B = A reads (R) or writes (W) B\'s data. Reading the Hub\'s theme is left out (every app does it).', '', '```mermaid', 'flowchart LR']
    for a in APPS: L.append(f'  {a[0]}["{short[a[0]]}"]')
    edges = collections.defaultdict(set)
    for key, *_ in APPS:
        for k, acc in matrix[key].items():
            tgt = store_owner.get(k)
            if not tgt or tgt == key or (k == 'hub' and key != 'hub'): continue
            edges[(key, tgt)] |= acc
    for (a1, b1), acc in sorted(edges.items()): L.append(f'  {a1} -->|{"".join(sorted(acc))}| {b1}')
    L += ['```']
    L += ['', '## Every link between apps, in detail', '',
          'Each row is one app using another app\'s data. "Via" names the functions that do it (R = read, W = write).', '',
          '| From app | Uses data of | Access | Via functions |', '|---|---|---|---|']
    owner = {a[0]: a[4] for a in APPS}
    for key, name, *_ in APPS:
        for k in keys:
            if k == owner[key] or k not in matrix[key]: continue
            if k == 'hub' and key != 'hub': note_txt = ' (theme and look)'
            else: note_txt = ''
            fns = sorted(VIA[key].get(k, []))
            L.append(f'| {name.split(" (")[0]} | {STORE_NAMES[k].split(" (")[0]}{note_txt} | {"".join(sorted(matrix[key][k]))} | ' + (', '.join(f'`{f}`' for f in fns[:12]) + (' …' if len(fns) > 12 else '') if fns else 'seen in the test trace') + ' |')
    L += ['', '## Store names', ''] + [f'- **{k}**: {v}' for k, v in STORE_NAMES.items()]
    L += ['', '## Each store and who uses it', '']
    for k in keys:
        users = [(n.split(' (')[0], ''.join(sorted(matrix[a].get(k, set())))) for a, n, *_ in APPS if matrix[a].get(k)]
        if users: L.append(f'- **{STORE_NAMES[k]}**: ' + ', '.join(f'{u} ({acc})' for u, acc in users))
    open(os.path.join(OUT, 'integration-matrix.md'), 'w').write('\n'.join(L) + '\n')

    # index
    L = ['# System map: every app in detail', '', f'_Generated by `tools/docs/build_system_map.py` on {datetime.date.today()}._', '',
         'Start with the hand-written overview in [../SYSTEM-MAP.md](../SYSTEM-MAP.md) and [../FEATURE-MAP.md](../FEATURE-MAP.md).',
         'The pages here are generated from the code, so they list everything: every control, function, data store and link.',
         'To find something, search the repo (GitHub search, or Ctrl+F on a page) for a word on the button or a function name.', '',
         '| App | Page | Tabs/screens | Controls | Functions | Data stores | Warnings |', '|---|---|---|---|---|---|---|']
    for key, name, page, nv, nctl, nfn, ops, missing in summary:
        L.append(f'| [{name.split(" (")[0]}]({key}.md) | `{page}` | {nv} | {nctl} | {nfn} | {len(ops)} | {"⚠ missing: " + ", ".join(missing) if missing else ""} |')
    L += ['', '- [Integration matrix](integration-matrix.md): which app reads and writes which store.',
          '- [Shared code](shared-code.md): the cores used by apps and widgets.']
    open(os.path.join(OUT, 'README.md'), 'w').write('\n'.join(L) + '\n')
    print('wrote', len(APPS) + 3, 'pages to', OUT)

if __name__ == '__main__':
    main()
