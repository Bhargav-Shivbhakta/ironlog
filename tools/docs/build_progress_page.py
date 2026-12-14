#!/usr/bin/env python3
"""Build the owner's progress page (one self-contained HTML file) from the repo's own docs.

Reads docs/BOARD.md (tasks and states), docs/PLAN.md (steps), docs/system-map/integration-matrix.md
(the current app's data links) and docs/architecture/ (the new architecture, when written).
Usage: python3 tools/docs/build_progress_page.py OUT.html
Re-run and republish after every board change, so the page never drifts from the docs.
"""
import html, json, os, re, sys, datetime, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
REPO_URL = 'https://github.com/Bhargav-Shivbhakta/ironlog/blob/main/'

# Plan steps (PLAN.md). Status is set by the program lead when a gate is passed: done / now / next.
STEPS = [
    ('0', 'Urgent fixes', 'now'),
    ('1', 'Foundation', 'done'),
    ('2', 'Decisions', 'now'),
    ('3', 'Design', 'now'),
    ('4', 'Core', 'next'),
    ('5', 'Today + widgets', 'next'),
    ('6', 'Apps', 'next'),
    ('7', 'Launch', 'next'),
]

ENGINES = [
    ('Foundation', ['Bus', 'Data', 'Sync', 'Identity', 'Sharing', 'Settings', 'History', 'Backup', 'Locale', 'Entitlements', 'Flags', 'Telemetry']),
    ('Time & planning', ['Time', 'Repeat', 'Routines', 'Agenda', 'Reminders', 'Tick', 'Timers', 'Weather']),
    ('Life domains', ['Inventory', 'Shopping', 'Nutrition', 'Body', 'Training', 'Skin', 'Tasks', 'Chores', 'Money', 'Goals']),
    ('Intelligence', ['Insights', 'AI', 'Command', 'Automations', 'Search']),
    ('Presentation', ['UI', 'Widgets', 'Media']),
]


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()


def md_inline(s):
    s = html.escape(s)
    s = re.sub(r'\*\*(.+?)\*\*', r'\1', s)
    s = re.sub(r'`(.+?)`', r'<code>\1</code>', s)
    s = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', s)
    return s


def state_class(st):
    s = st.lower()
    if s.startswith('done') or s.startswith('verified') or s.startswith('(draft verified') or 'draft verified' in s:
        return 'done'
    if s.startswith('to do'):
        return 'todo'
    if s.startswith('blocked'):
        return 'blocked'
    return 'active'


def board():
    phases, cur = [], None
    for line in read('docs/BOARD.md').splitlines():
        if line.startswith('## '):
            cur = {'name': line[3:].strip(), 'tasks': []}
            phases.append(cur)
            continue
        m = re.match(r'^\| (T-\d+) \| (.*)$', line)
        if m and cur is not None:
            cells = [c.strip() for c in m.group(2).rstrip('|').split(' | ')]
            task = cells[0]
            owner = cells[1] if len(cells) > 1 else ''
            # State is the cell after the rules column when there is one, else the last cell.
            state = ''
            for c in cells[2:]:
                if re.match(r'^(To do|Doing|Done|Verified|Review|Verify|Blocked|Draft)', c):
                    state = c
                    break
            if not state:
                state = cells[-1]
            cur['tasks'].append({'id': m.group(1), 'task': task, 'owner': owner, 'state': state, 'cls': state_class(state)})
    return [p for p in phases if p['tasks']]


def mermaid():
    t = read('docs/system-map/integration-matrix.md')
    m = re.search(r'```mermaid\n(.*?)```', t, re.S)
    return m.group(1) if m else ''


def arch_files():
    d = os.path.join(ROOT, 'docs/architecture')
    if not os.path.isdir(d):
        return []
    out = []
    for f in sorted(os.listdir(d)):
        if f.endswith('.md'):
            first = ''
            for line in open(os.path.join(d, f), encoding='utf-8'):
                if line.startswith('# '):
                    first = line[2:].strip()
                    break
            out.append((f, first or f))
    return out


def main(out):
    phases = board()
    all_tasks = [t for p in phases for t in p['tasks']]
    counts = {k: sum(1 for t in all_tasks if t['cls'] == k) for k in ('done', 'active', 'todo', 'blocked')}
    try:
        commit = subprocess.check_output(['git', '-C', ROOT, 'log', '-1', '--format=%h · %cd', '--date=format:%d %b %Y %H:%M'], text=True).strip()
    except Exception:
        commit = ''
    arch = arch_files()

    steps_html = ''.join(
        f'<li class="st {s}"><span class="dot"></span><span class="n">Step {n}</span><span class="t">{html.escape(t)}</span>'
        f'<span class="s">{ {"done": "Done", "now": "In progress", "next": "Later"}[s] }</span></li>'
        for n, t, s in STEPS)

    def phase_html(p):
        rows = ''.join(
            f'<tr class="r {t["cls"]}" data-c="{t["cls"]}"><td class="id">{t["id"]}</td><td>{md_inline(t["task"])}</td>'
            f'<td class="ow">{md_inline(t["owner"])}</td><td><span class="chip {t["cls"]}">{md_inline(t["state"])}</span></td></tr>'
            for t in p['tasks'])
        d = sum(1 for t in p['tasks'] if t['cls'] == 'done')
        n = len(p['tasks'])
        return (f'<section class="ph"><div class="phh"><h3>{md_inline(p["name"])}</h3><span class="pc">{d} of {n} done</span>'
                f'<span class="bar"><i style="width:{round(100*d/n)}%"></i></span></div>'
                f'<div class="scroll"><table class="stack"><thead><tr><th>ID</th><th>Task</th><th>Owner</th><th>State</th></tr></thead>'
                f'<tbody>{rows}</tbody></table></div></section>')

    phases_html = ''.join(phase_html(p) for p in phases)
    engines_html = ''.join(
        f'<div class="lay"><h4>{html.escape(name)}</h4><ul>' + ''.join(f'<li>{html.escape(e)}</li>' for e in es) + '</ul></div>'
        for name, es in ENGINES)
    if arch:
        arch_html = '<ul class="files">' + ''.join(
            f'<li><a href="{REPO_URL}docs/architecture/{html.escape(f)}">{html.escape(title)}</a></li>' for f, title in arch) + '</ul>'
    else:
        arch_html = '<p class="muted">Being written by the architecture lead. This section fills in as each part lands.</p>'

    page = TEMPLATE
    for k, v in {
        '%COMMIT%': html.escape(commit), '%DONE%': str(counts['done']), '%ACTIVE%': str(counts['active']),
        '%TODO%': str(counts['todo']), '%TOTAL%': str(len(all_tasks)), '%STEPS%': steps_html,
        '%PHASES%': phases_html, '%MERMAID%': html.escape(mermaid()), '%ENGINES%': engines_html, '%ARCH%': arch_html,
        '%NENG%': str(sum(len(e) for _, e in ENGINES)),
    }.items():
        page = page.replace(k, v)
    with open(out, 'w', encoding='utf-8') as f:
        f.write(page)
    print(out, len(all_tasks), 'tasks', counts)


TEMPLATE = r'''<title>Home Hub progress</title>
<meta name="claude:search" content="A progress page for the Home Hub rebuild. It shows the plan's steps as a route, every task on the board with its owner and state, a map of how today's apps share data, and the proposed engines of the new architecture. It looks like an engineering datasheet with a blue title strip and dense tables.">
<meta name="claude:viewport-fit-sides" content="cover">
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* VOICE work
   IDEA an engineering datasheet for a build in progress
   PICTURE the plan as one route of stations, the current ones lit
   COLOUR white ground, black ink, cobalt strip and marks, green for done, amber for in progress
   TYPE Space Grotesk + Inter
   LAYOUT strip with title and counts, route full width, then board, map, engines; phone stacks */
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#0a0d18);--ink:light-dark(#0b0d14,#eef1fb);--mut:light-dark(#4a5162,#a9b0c4);--line:light-dark(#d9deea,#252b40);--zone:light-dark(#eef2ff,#121831);--blue:light-dark(#1240e0,#7b9bff);--done:light-dark(#0f7a43,#4fd18b);--act:light-dark(#a35a00,#ffb547);--todo:light-dark(#5b6275,#9aa1b5)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip}
.band{padding-block:clamp(24px,3.5vw,48px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
.in{max-width:1240px;margin:0 auto}
.strip{background:#1240e0;color:#fff;margin-top:calc(-1*env(safe-area-inset-top,0px));padding-top:calc(env(safe-area-inset-top,0px) + 28px)}
.strip .in{display:flex;flex-wrap:wrap;gap:20px 40px;align-items:flex-end;justify-content:space-between}
h1{font:600 clamp(32px,4.4vw,48px)/1.05 'Space Grotesk',Inter,sans-serif;letter-spacing:-.02em;margin:0}
.sub{margin:8px 0 0;color:#dfe6ff;font-size:16px}
.nums{display:flex;gap:28px;flex-wrap:wrap}
.num b{display:block;font:600 40px/1 'Space Grotesk',sans-serif}
.num span{font-size:14px;color:#dfe6ff}
h2{font:600 26px/1.15 'Space Grotesk',sans-serif;letter-spacing:-.01em;margin:0 0 6px}
.lead{margin:0 0 20px;color:var(--mut);max-width:70ch}
.route{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(8,minmax(0,1fr));position:relative}
.route:before{content:"";position:absolute;left:6%;right:6%;top:15px;height:4px;background:var(--line)}
.st{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:0 4px}
.dot{width:34px;height:34px;border-radius:50%;background:var(--bg);border:4px solid var(--line);position:relative;z-index:1}
.st.done .dot{background:var(--done);border-color:var(--done)}
.st.now .dot{background:var(--bg);border-color:var(--act);box-shadow:0 0 0 6px color-mix(in srgb,var(--act) 22%,transparent)}
.n{font-size:13px;color:var(--mut);margin-top:6px}
.t{font:600 16px/1.2 'Space Grotesk',sans-serif}
.s{font-size:13px;color:var(--mut)}
.st.done .s{color:var(--done)}.st.now .s{color:var(--act)}
.filters{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px}
.filters button{font:500 15px Inter,sans-serif;min-height:44px;padding:0 16px;border-radius:22px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer}
.filters button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.ph{border:1px solid var(--line);border-radius:10px;margin:0 0 16px;overflow:hidden}
.phh{display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:12px 16px;background:var(--zone)}
.phh h3{font:600 18px/1.2 'Space Grotesk',sans-serif;margin:0;flex:1 1 280px}
.pc{font-size:14px;color:var(--mut);white-space:nowrap}
.bar{width:120px;height:8px;border-radius:4px;background:var(--line);overflow:hidden}.bar i{display:block;height:100%;background:var(--done)}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:15px}
th{text-align:left;font-weight:600;color:var(--mut);font-size:13px;padding:8px 12px;border-bottom:1px solid var(--line)}
td{padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}
tr:last-child td{border-bottom:0}
.id{font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--mut);font-size:14px}
.ow{color:var(--mut);font-size:14px;width:22%}
td:last-child{width:22%}
code{font-size:13px;background:var(--zone);padding:1px 4px;border-radius:4px;overflow-wrap:anywhere}
.chip{display:inline-block;font-size:13px;line-height:1.35;padding:3px 9px;border-radius:12px;border:1px solid currentColor}
.chip.done{color:var(--done)}.chip.active{color:var(--act)}.chip.todo{color:var(--todo)}.chip.blocked{color:#d0342c}
.two{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:32px}
.map{border:1px solid var(--line);border-radius:10px;padding:12px;overflow-x:auto;background:var(--bg)}
.map pre{margin:0;min-width:640px}
.lays{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}
.lay{border:1px solid var(--line);border-radius:10px;padding:12px 14px;background:var(--zone)}
.lay h4{margin:0 0 6px;font:600 16px 'Space Grotesk',sans-serif;color:var(--blue)}
.lay ul{margin:0;padding-left:18px;font-size:15px}
.files a{color:var(--blue)}
.muted{color:var(--mut)}
.foot{font-size:13px;color:var(--mut)}
@media(max-width:900px){.two{grid-template-columns:minmax(0,1fr)}}
@media(max-width:700px){.route{grid-template-columns:minmax(0,1fr);gap:10px}.route:before{left:15px;right:auto;top:8px;bottom:8px;width:4px;height:auto}.st{flex-direction:row;text-align:left;gap:12px}.n{margin:0;width:56px}.t{flex:1}}
@media(max-width:600px){table{font-size:14px}.stack thead{display:none}.stack tr{display:grid;padding:10px 12px;border-bottom:1px solid var(--line)}.stack td{border:0;padding:2px 0;width:auto!important}}
</style>

<header class="band strip"><div class="in">
<div><h1>Home Hub rebuild</h1><p class="sub">Foundation done and verified. Decisions and the new architecture are in progress.</p></div>
<div class="nums"><div class="num"><b>%DONE%</b><span>done or verified</span></div><div class="num"><b>%ACTIVE%</b><span>in progress</span></div><div class="num"><b>%TODO%</b><span>to do</span></div></div>
</div></header>

<section class="band"><div class="in">
<h2>Where we are in the plan</h2>
<p class="lead">Each step has a gate you approve before the next one starts (PLAN.md).</p>
<ol class="route">%STEPS%</ol>
</div></section>

<section class="band" style="padding-top:0"><div class="in">
<h2>Every task</h2>
<p class="lead">%TOTAL% tasks from BOARD.md, by phase. Nothing is marked done without an independent check.</p>
<div class="filters" role="group" aria-label="Filter tasks">
<button type="button" id="f-all" data-f="all" aria-pressed="true">All</button>
<button type="button" id="f-active" data-f="active" aria-pressed="false">In progress</button>
<button type="button" id="f-todo" data-f="todo" aria-pressed="false">To do</button>
<button type="button" id="f-done" data-f="done" aria-pressed="false">Done</button>
</div>
%PHASES%
</div></section>

<section class="band" style="padding-top:0"><div class="in two">
<div><h2>Today's app: who uses whose data</h2>
<p class="lead">From the generated system map. An arrow means one app reads (R) or writes (W) another's data. The rebuild replaces this web with shared engines.</p>
<div class="map"><pre class="mermaid">%MERMAID%</pre></div></div>
<div><h2>New architecture</h2>
<p class="lead">%NENG% engines in five layers, from the architecture lead's draft (awaiting verification and your approval). Each does one job once, for every app; apps talk through events.</p>
<div class="lays">%ENGINES%</div>
<h2 style="margin-top:24px;font-size:20px">Architecture documents</h2>
%ARCH%</div>
</div></section>

<footer class="band" style="padding-top:0"><div class="in foot">Built from the repo docs at commit %COMMIT%.</div></footer>

<script>
{
  const btns = document.querySelectorAll('.filters button');
  const apply = f => {
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === f)));
    document.querySelectorAll('tr.r').forEach(r => { r.hidden = !(f === 'all' || r.dataset.c === f); });
    document.querySelectorAll('.ph').forEach(p => { p.hidden = !p.querySelector('tr.r:not([hidden])'); });
  };
  btns.forEach(b => b.addEventListener('click', () => apply(b.dataset.f)));
}
</script>
'''

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'progress.html')
