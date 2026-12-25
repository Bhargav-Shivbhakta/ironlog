#!/usr/bin/env python3
"""Build design/tokens.css from design/tokens.json (the source of truth).

Also measures every text/background pair the design system allows (WCAG 2.x contrast) and
  - writes the table into docs/design-system/colour.md between <!-- contrast:start --> and <!-- contrast:end -->
  - copies tokens.css into design/preview.html and design/today-mockup.html between /* tokens:start */ and /* tokens:end */
Exit code 1 if any pair is below its target (rule X-1), so it can run as a check.

Usage: python3 tools/design/build_tokens.py [--check]   (--check: measure only, write nothing)
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC, CSS = ROOT / 'design/tokens.json', ROOT / 'design/tokens.css'
DOC = ROOT / 'docs/design-system/colour.md'
PAGES = [ROOT / 'design/preview.html', ROOT / 'design/today-mockup.html']  # pages that inline the tokens
LOOKS_CSS = ROOT / 'design/looks.css'  # hand-written component skins per look, inlined between /* looks:start */ and /* looks:end */
T = json.loads(SRC.read_text())


def get(path):
    node = T
    for part in path.split('.'):
        node = node[part]
    return node


def val(v):
    """Resolve {a.b.c} references (recursively)."""
    if isinstance(v, str):
        m = re.fullmatch(r'\{([^}]+)\}', v)
        if m:
            return val(get(m.group(1)))
    return v


def items(d):
    return [(k, v) for k, v in d.items() if not k.startswith('$')]


# ---------- contrast ----------
def rgb(h):
    h = h.lstrip('#')
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def lum(h):
    f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (x / 255 for x in rgb(h))
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)


def mix(a, b, t):
    """t parts of b into a (sRGB)."""
    A, B = rgb(a), rgb(b)
    return '#' + ''.join('%02X' % round(A[i] * (1 - t) + B[i] * t) for i in range(3))


def states(app_theme):
    """Derived hover/pressed fills: toward black under light text, toward white under dark text."""
    a, on = app_theme['button'], app_theme['on-button']
    toward = '#000000' if lum(on) > 0.5 else '#FFFFFF'
    return {'hover': mix(a, toward, get('state.hover')), 'pressed': mix(a, toward, get('state.pressed'))}


def ratio(a, b):
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


THEME_PAIRS = [  # (text or graphic, background, target, what it is)
    ('ink', 'bg', 4.5, 'body text'), ('ink', 'surface', 4.5, 'body text'), ('ink', 'raised', 4.5, 'body text'),
    ('ink', 'fill', 4.5, 'text on control fill'),
    ('ink-2', 'bg', 4.5, 'secondary text'), ('ink-2', 'surface', 4.5, 'secondary text'),
    ('ink-2', 'raised', 4.5, 'secondary text'), ('ink-2', 'fill', 4.5, 'secondary text'),
    ('ink-3', 'bg', 4.5, 'captions, placeholders'), ('ink-3', 'surface', 4.5, 'captions, placeholders'),
    ('ink-3', 'raised', 4.5, 'captions'), ('ink-3', 'fill', 4.5, 'disabled text'),
    ('line-strong', 'surface', 3.0, 'field border (non-text)'), ('line-strong', 'bg', 3.0, 'field border (non-text)'),
    ('focus', 'bg', 3.0, 'focus ring (non-text)'), ('focus', 'surface', 3.0, 'focus ring (non-text)'),
    ('success', 'surface', 4.5, 'status text'), ('success', 'success-soft', 4.5, 'status text on tint'),
    ('warning', 'surface', 4.5, 'status text'), ('warning', 'warning-soft', 4.5, 'status text on tint'),
    ('danger', 'surface', 4.5, 'status text'), ('danger', 'danger-soft', 4.5, 'status text on tint'),
    ('on-danger', 'danger', 4.5, 'destructive button'),
    ('info', 'surface', 4.5, 'status text'), ('info', 'info-soft', 4.5, 'status text on tint'),
    ('on-person', 'person-1', 4.5, 'avatar initial'), ('on-person', 'person-2', 4.5, 'avatar initial'),
]
APP_PAIRS = [  # (fg key, bg key, target, column title); keys: app keys, or theme keys prefixed with t:
    ('on-button', 'button', 4.5, 'button label'), ('on-button', 'hover', 4.5, 'label / hover'),
    ('on-button', 'pressed', 4.5, 'label / pressed'),
    ('ink', 't:bg', 4.5, 'ink / bg'), ('ink', 't:surface', 4.5, 'ink / surface'), ('ink', 't:raised', 4.5, 'ink / raised'),
    ('ink', 'soft', 4.5, 'ink / soft'), ('t:ink', 'soft', 4.5, 'text / soft'), ('t:ink-2', 'soft', 4.5, 'text-2 / soft'),
    ('t:ink-3', 'soft', 4.5, 'text-3 / soft'), ('on-accent', 'accent', 3.0, 'glyph / accent (3:1)'),
    ('graphic', 't:bg', 3.0, 'graphic / bg (3:1)'), ('graphic', 't:surface', 3.0, 'graphic / surface (3:1)'),
    ('graphic', 't:raised', 3.0, 'graphic / raised (3:1)'), ('graphic', 'soft', 3.0, 'graphic / track (3:1)'),
]
THEMES = ('light', 'dark', 'light-more', 'dark-more')  # -more: prefers-contrast: more


def theme_colours(name):
    base = name.split('-')[0]
    c = {k: val(v) for k, v in items(get('color.theme.' + base))}
    if name.endswith('-more'):
        c.update(get('contrast-more.' + base))
    return c


def app_colours(app, name):
    base = name.split('-')[0]
    a = dict(app[base])
    if name.endswith('-more'):
        a.update(app['contrast'][base])
        a['on-accent'] = a['on-button']  # the contrast accent is the button colour, so glyphs follow its label
    return dict(a, **states(a))


def measure():
    rows, apps, fails = {}, {}, []
    for th in THEMES:
        c = theme_colours(th)
        rows[th] = []
        for fg, bg, need, what in THEME_PAIRS:
            r = ratio(c[fg], c[bg])
            rows[th].append((fg, bg, c[fg], c[bg], r, need, what))
            if r < need:
                fails.append(f'{th}: {fg} on {bg} = {r:.2f} < {need}')
        apps[th] = []
        for key, app in items(get('color.app')):
            a = app_colours(app, th)
            pick = lambda k: c[k[2:]] if k.startswith('t:') else a[k]
            res = []
            for fg, bg, need, col in APP_PAIRS:
                r = ratio(pick(fg), pick(bg))
                res.append((r, need))
                if r < need:
                    fails.append(f'{th}: {key} {col} = {r:.2f} < {need}')
            apps[th].append((key, app['name'], a, res))
    # Post-it note colours: text on the card, and the edge (dot, swatch ring) against the card and the theme's surfaces
    for th in THEMES:
        c = theme_colours(th)
        for key, n in note_colours(th):
            for what, fg, bg, need in ([(f'{fg} on note {key}', n[fg], n['bg'], 4.5) for fg in ('ink', 'ink-2')] +
                                       [(f'note {key} edge on {bg}', n['edge'], c[bg], 3.0) for bg in ('bg', 'surface', 'raised')]):
                r = ratio(fg, bg)
                if r < need:
                    fails.append(f'{th}: {what} = {r:.2f} < {need}')
    return rows, apps, fails


def note_colours(th):
    """[(name, {bg, ink, ink-2, edge})]; Increase contrast: the text goes to the theme's own strongest ink."""
    out = []
    for key, n in items(get('color.note.' + th.split('-')[0])):
        n = dict(n)
        if th.endswith('-more'):
            n['ink'] = n['ink-2'] = '#FFFFFF' if th.startswith('dark') else '#000000'
        out.append((key, n))
    return out


def glass_measure():
    """Text on glass, against the two extreme backdrops (pure black, pure white). Compositing is per channel and
    monotonic, so if text passes over both it passes over anything that can scroll behind the glass.
    Glass has no colour of its own: its base is the theme's surface colour."""
    out, fails = {}, []
    for th in THEMES:
        c, base = theme_colours(th), th.split('-')[0]
        t = get('glass.contrast-tint') if th.endswith('-more') else get('glass.' + base)['tint']
        worst = []
        for txt in get('glass.text'):
            for back in ('#000000', '#FFFFFF'):
                r = ratio(c[txt], mix(back, c['surface'], t))
                worst.append((r, txt, back))
                if r < 4.5:
                    fails.append(f'{th}: glass {txt} over {back} = {r:.2f} < 4.5')
        need = 0.0  # smallest tint that passes
        while need < 1 and not all(ratio(c[x], mix(b, c['surface'], need)) >= 4.5
                                   for x in get('glass.text') for b in ('#000000', '#FFFFFF')):
            need = round(need + 0.01, 2)
        out[th] = (t, need, min(worst))
    return out, fails


TITLES = {'light': 'Light theme (every app except Training)', 'dark': 'Dark theme (not shipped; base for a later dark mode for all apps)',
          'light-more': 'Light, Increase contrast', 'dark-more': 'Dark, Increase contrast'}


def contrast_md(rows, apps, glass=None):
    out = ['Generated by `tools/design/build_tokens.py` from `design/tokens.json`. Do not edit by hand.', '',
           'Targets (X-1): 4.5:1 for text, 3:1 for large text, glyphs and control boundaries (WCAG 1.4.11).',
           'Every pair below passes; the build fails if one does not. The vivid `accent` itself is used for fills, rings '
           'and tints next to text that carries the value; anything that must stand alone uses `ink`.', '']
    for th in THEMES:
        title = TITLES[th]
        if not th.endswith('-more'):
            out += [f'### {title}: semantic pairs', '', '| Foreground | Background | Colours | Ratio | Target | Used for |',
                    '|---|---|---|--:|--:|---|']
            for fg, bg, cf, cb, r, need, what in rows[th]:
                out.append(f'| `{fg}` | `{bg}` | {cf} on {cb} | **{r:.2f}** | {need} | {what} |')
        else:
            worst = min(rows[th], key=lambda x: x[4] / x[5])
            out += [f'### {title}', '', f'All {len(rows[th])} semantic pairs pass (lowest {worst[4]:.2f} for `{worst[0]}` on `{worst[1]}`).']
        out += ['', f'{title}: app colours', '',
                '| App | accent | ink | button / label | soft | ' + ' | '.join(p[3] for p in APP_PAIRS) + ' |',
                '|---|---|---|---|---|' + '--:|' * len(APP_PAIRS)]
        for key, name, a, res in apps[th]:
            cells = ' | '.join(f'{r:.2f}' for r, _ in res)
            out.append(f"| {name} | {a['accent']} | {a['ink']} | {a['button']} / {a['on-button']} | {a['soft']} | {cells} |")
        out.append('')
    if glass:
        out += ['### Glass: text over the worst backdrop', '',
                'Text on glass (`' + '`, `'.join(get('glass.text')) + '`) measured over pure black and pure white behind the '
                'glass (base: the surface colour). Blur is ignored (it only helps).', '',
                '| Theme | Tint used | Smallest tint that passes | Worst ratio | Where |', '|---|--:|--:|--:|---|']
        for th, (t, need, w) in glass.items():
            out.append(f'| {TITLES[th]} | {round(t * 100)} % | {round(need * 100)} % | **{w[0]:.2f}** | {w[1]} over {w[2]} |')
        out.append('')
    return '\n'.join(out).rstrip() + '\n'


# ---------- looks (themes): Quiet precision, Almanac, Daylight (directions.html is the visual spec) ----------
LOOKS = [k for k, _ in items(get('look')) if k != 'default' and not k.startswith('$')]


def toward(c, target, need, against, step=0.02):
    """Mix c toward target until it reaches `need` against every colour in `against`."""
    t, out = 0.0, c
    while t <= 1 and not all(ratio(out, b) >= need for b in against):
        t = round(t + step, 3)
        out = mix(c, target, t)
    return out


def look_theme(lk, th):
    """Neutrals of a look; th is light or dark (Training)."""
    base = {k: val(v) for k, v in items(get('color.theme.' + th))}
    base.update(get(f'look.{lk}.{th}'))
    for k in ('success', 'danger', 'info', 'warning'):
        if k in get(f'look.{lk}.{th}'):
            base[k + '-soft'] = mix(base['surface'], base[k], 0.10)
    return base


def look_app(lk, key, th):
    c = look_theme(lk, th)
    spec = dict(get(f'look.{lk}.app').get(key, {}))
    if th == 'dark' and key == 'training':
        spec = {'accent': get(f'look.{lk}.training-dark.accent')}
    acc = spec['accent']
    surfaces = [c['bg'], c['surface'], c['raised']]
    if th == 'light':
        soft = mix(c['surface'], acc, 0.10)
        ink = toward(spec['ink'], '#000000', 4.5, surfaces + [c['fill'], soft]) if spec.get('ink') else toward(acc, '#000000', 4.8, surfaces + [c['fill'], soft])  # a given ink is kept if it passes on the look's surfaces, else deepened  # 4.8: margin for anti-aliasing on screen
        graphic = toward(spec.get('graphic', acc), '#000000', 3.0, surfaces + [c['track']])  # a given graphic is kept if it passes, else deepened
        on_acc = '#FFFFFF' if ratio('#FFFFFF', acc) >= 3 else '#000000'
        a = {'accent': acc, 'graphic': graphic, 'on-accent': on_acc, 'ink': ink, 'soft': soft,
             'button': ink, 'on-button': '#FFFFFF'}
    else:
        soft = mix(c['surface'], acc, 0.16)
        ink = toward(acc, '#FFFFFF', 4.5, surfaces + [c['fill'], soft])  # the light ink is for light surfaces only
        graphic = toward(acc, '#FFFFFF', 3.0, surfaces + [c['track']])
        a = {'accent': acc, 'graphic': graphic, 'on-accent': '#000000', 'ink': ink, 'soft': soft,
             'button': ink, 'on-button': '#000000'}
    return dict(a, **states(a))


def composite(rgba, back):
    """An rgba(r,g,b,a) colour laid over an opaque hex colour."""
    m = re.match(r'rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)', rgba)
    if not m:
        return rgba
    r, g, b, a = int(m[1]), int(m[2]), int(m[3]), float(m[4])
    return mix(back, '#%02X%02X%02X' % (r, g, b), a)


def sky_at(sky, y):
    st = sky['stops']
    for (a, ca), (b, cb) in zip(st, st[1:]):
        if a <= y <= b:
            return mix(ca, cb, (y - a) / (b - a) if b > a else 0)
    return st[-1][1]


def look_measure():
    """Every pair each look uses. Returns {look: [(what, fg, bg, ratio, need)]}, fails."""
    out, fails = {}, []
    for lk in LOOKS:
        rows = []
        def chk(what, fg, bg, need):
            r = ratio(fg, bg)
            rows.append((what, fg, bg, r, need))
            if r < need:
                fails.append(f'look {lk}: {what} {fg} on {bg} = {r:.2f} < {need}')
        for th in ('light', 'dark'):
            c = look_theme(lk, th)
            for n, v in items(get('color.list.' + th)):
                for bg in ('bg', 'surface', 'raised'):
                    chk(f'{th} list dot {n} / {bg} (3:1)', v, c[bg], 3.0)
            for n, v in items(get('color.draw.' + th)):
                for bg, under in [(k, c[k]) for k in ('bg', 'surface', 'raised')] + [('note ' + k, x['bg']) for k, x in note_colours(th)]:
                    chk(f'{th} drawing ink {n} / {bg} (3:1)', v, under, 3.0)
            for fg in ('ink', 'ink-2', 'ink-3'):
                for bg in ('bg', 'surface', 'raised', 'fill', 'sec'):
                    chk(f'{th} {fg} / {bg}', c[fg], c[bg], 4.5)
            for bg in ('bg', 'surface'):
                chk(f'{th} line-strong / {bg} (ticks, field borders)', c['line-strong'], c[bg], 3.0)
                chk(f'{th} focus / {bg}', c['focus'], c[bg], 3.0)
            chk(f'{th} toast text', c['on-toast'], c['toast'], 4.5)
            for k in ('person-1', 'person-2'):
                chk(f'{th} avatar initial / {k}', c['on-person'], c[k], 4.5)
            for k in ('success', 'danger', 'info', 'warning'):
                if k in get(f'look.{lk}.{th}'):
                    chk(f'{th} {k} / surface', c[k], c['surface'], 4.5)
                    chk(f'{th} {k} / {k}-soft', c[k], c[k + '-soft'], 4.5)
                    chk(f'{th} white / {k} (destructive button)' if k == 'danger' else f'{th} {k} / bg', '#FFFFFF' if k == 'danger' else c[k], c[k] if k == 'danger' else c['bg'], 4.5)
            if th == 'dark':
                tr = look_app(lk, 'training', 'dark')
                pill = mix(c['surface'], '#000000', 0.12)
                chk('dark tab label / pill', c['ink-2'], pill, 4.5)
                chk('dark selected tab label / soft', tr['ink'], tr['soft'], 4.5)
                chk('dark primary button label / lime', tr['on-button'], tr['button'], 4.5)
                chk('dark tick stroke / surface (3:1)', c['line-strong'], c['surface'], 3.0)
                chk('dark chip pressed / ink fill', c['surface'], c['ink'], 4.5)
            if 'deep' in c:
                for fg in ('ink', 'ink-2'):
                    chk(f'{th} {fg} / deep (masthead)', c[fg], c['deep'], 4.5)
            apps = [k for k, _ in items(get('color.app'))]  # every app, also inside Training dark (another app shown there)
            for key in apps:
                a = look_app(lk, key, th)
                for bg in ('bg', 'surface', 'raised', 'fill'):
                    chk(f'{th} {key} ink / {bg}', a['ink'], c[bg], 4.5)
                chk(f'{th} {key} ink / soft', a['ink'], a['soft'], 4.5)
                chk(f'{th} {key}: text / soft (another app\'s notice)', c['ink'], a['soft'], 4.5)
                chk(f'{th} {key}: secondary text / soft', c['ink-2'], a['soft'], 4.5)
                for bg in ('bg', 'surface', 'raised', 'track'):
                    chk(f'{th} {key} graphic / {bg} (3:1)', a['graphic'], c[bg], 3.0)
                chk(f'{th} {key} glyph / accent (3:1)', a['on-accent'], a['accent'], 3.0)
                for st in ('button', 'hover', 'pressed'):
                    chk(f'{th} {key} button label / {st}', a['on-button'], a[st], 4.5)
            if th == 'light':
                b = get(f'look.{lk}.button')
                if b['primary'] == 'ink':
                    chk('primary button label / ink fill', b['primary-label'], c['ink'], 4.5)
                sec_bg = c['surface'] if b['secondary'] == 'transparent' else c[b['secondary']]
                chk('secondary button label', c['ink'], sec_bg, 4.5)
                if 'ok' in b:
                    chk('"done" button text (ok)', b['ok'], c['surface'], 4.5)
                tb = get(f'look.{lk}.tabbar')
                for back in ('#000000', '#FFFFFF'):
                    pill = composite(tb['pill'], back)
                    chk(f'tab label / tab bar over {back}', tb['label'], pill, 4.5)
                    for key in [k for k, _ in items(get('color.app'))]:
                        ink = look_app(lk, key, 'light')['ink']
                        cur = tb['current-bg']
                        cur_bg = look_app(lk, key, 'light')['soft'] if cur == 'soft' else (cur if cur.startswith('#') else mix(pill, ink, 0.12 if '12%' in cur else 0.09))
                        lab = tb['current-label']
                        lab = ink if 'navc' in lab and '80%' not in lab else (mix(ink, '#000000', 0.2) if '80%' in lab else lab)
                        chk(f'{key} selected tab label over {back}', lab, cur_bg, 4.5)
                t = get(f'look.{lk}.tick')
                # an empty tick is only its ring: 3:1 on every surface a tick sits on (A6: Precision's ring was 2.8:1 on the grey fill, Daylight's thin ring read 2:1)
                for back in ('surface', 'fill', 'bg', 'sec'):
                    if str(c.get(back, '')).startswith('#'):
                        chk(f'empty tick ring / {back} (3:1)', t['stroke'], c[back], 3.0)
                if t['check'] == 'ink':
                    chk('tick mark / done fill', c['ink'], t['done-fill'], 3.0)
                for back_y in ((0.0, 0.1, 0.2, 0.3) if get(f'look.{lk}.banner') == 'sky' else ()):
                    for name, sky in items(get(f'look.{lk}.sky')):
                        chk(f'hero white text on {name} sky at {int(back_y * 100)} %', '#FFFFFF', sky_at(sky, back_y), 4.5)
        out[lk] = rows
    return out, fails


def btn_set(lk, th, bt):
    """Every button kind's fill, label, hover and pressed colours for one look and theme.
    Light fills darken on hover/press (labels are light); dark fills lighten (labels are dark).
    Labels are always tokens of the same theme, never a fixed light colour, so no white label can land on a light fill."""
    dark = th == 'dark'
    step = (lambda v, n: f'color-mix(in srgb, var({v}), #FFFFFF {n}%)') if dark else (lambda v, n: f'color-mix(in srgb, var({v}), #000000 {n}%)')
    acc_bg, acc_fg = ('var(--color-button)', 'var(--color-on-button)') if dark else ('var(--color-accent-ink)', '#FFFFFF')
    out = [f'--btn-pri-hover: {step("--btn-pri-bg", 10)};', f'--btn-pri-press: {step("--btn-pri-bg", 18)};',
           f'--btn-acc-bg: {acc_bg};', f'--btn-acc-fg: {acc_fg};',
           f'--btn-acc-hover: {step("--btn-acc-bg", 10)};', f'--btn-acc-press: {step("--btn-acc-bg", 18)};',
           '--btn-sec-hover: color-mix(in srgb, var(--color-ink) 8%, var(--btn-sec-bg));',
           '--btn-sec-press: color-mix(in srgb, var(--color-ink) 14%, var(--btn-sec-bg));',
           '--btn-tint-bg: var(--color-accent-soft);', '--btn-tint-fg: var(--color-accent-ink);',
           '--btn-dgr-bg: var(--color-danger);', '--btn-dgr-fg: var(--color-on-danger);',
           f'--btn-dgr-hover: {step("--btn-dgr-bg", 10)};', f'--btn-dgr-press: {step("--btn-dgr-bg", 18)};',
           '--btn-dis-bg: var(--color-fill);', '--btn-dis-fg: var(--color-ink-2);',
           f"--chip-ring: {('inset 0 0 0 1.5px var(--color-line-strong)' if dark else 'inset 0 0 0 1.5px ' + bt['secondary-ring'].split()[-1]) if lk == 'almanac' else 'none'};"]
    if lk == 'almanac':
        out += ['--chip-on-bg: var(--color-ink);', '--chip-on-fg: var(--color-surface);', '--chip-on-ring: none;']
    elif lk == 'daylight':
        out += [f'--chip-on-bg: {acc_bg};', f'--chip-on-fg: {acc_fg};', '--chip-on-ring: none;']
    else:
        # dark: the accent ink alone reads 4.3-4.5:1 on its own tint, so the label is lifted toward white (5.5:1 and up)
        out += ['--chip-on-bg: color-mix(in srgb, var(--color-accent-ink) ' + ('14' if dark else '11') + '%, var(--color-surface));',
                '--chip-on-fg: ' + ('color-mix(in srgb, var(--color-accent-ink), #FFFFFF 28%)' if dark else 'color-mix(in srgb, var(--color-accent-ink), #000 18%)') + ';',
                '--chip-on-ring: inset 0 0 0 1.5px var(--color-accent-ink);']
    return out


def looks_css():
    fam = lambda xs: ', '.join(f'"{x}"' if ' ' in x else x for x in xs)
    L = ['/* looks: Quiet precision (default), Almanac, Daylight. data-look on <html>; Training in the same look; the dark scopes are not shipped (base for a later dark mode). */']
    for lk in LOOKS:
        f = get(f'look.{lk}.font')
        sh, sp, bt, tb, tk = (get(f'look.{lk}.{x}') for x in ('shape', 'shadow', 'button', 'tabbar', 'tick'))
        for th in ('light', 'dark'):
            c = look_theme(lk, th)
            b = [f'color-scheme: only {th};']  # 'only' opts out of browser auto-dark (Chrome Android, Samsung), which re-colours fills but not labels
            for k in ('bg', 'surface', 'raised', 'fill', 'sec', 'deep', 'ink', 'ink-2', 'ink-3', 'line', 'line-strong',
                      'track', 'focus', 'toast', 'on-toast', 'success', 'success-soft', 'danger', 'danger-soft',
                      'info', 'info-soft', 'warning', 'warning-soft', 'person-1', 'person-2'):
                if k in c:
                    b.append(f'--color-{k}: {c[k]};')
            apps = [k for k, _ in items(get('color.app'))]
            for key in apps:
                a = look_app(lk, key, th)  # dark sections get every app's dark values, not only Training's
                b.append(' '.join(f'--app-{key}-{part}: {v};' for part, v in a.items()))
            if th == 'light':
                b += [f"--font-sans: {fam(f['text'])};", f"--font-display: {fam(f['display'])};",
                      f"--font-serif: {fam(f['serif'] or f['display'])};",
                      f"--font-num: {fam(f['serif'] or f['display'])};",
                      f"--look-serif: {1 if f['serif'] else 0};"]
                b += [f'--look-{k}-radius: {px(v)};' for k, v in sh.items()]
                b += [f"--look-card-shadow: {sp['card']};", f"--look-card-border: {sp['card-border']};",
                      f"--look-raised-shadow: {sp['raised']};", '--shadow-1: var(--look-card-shadow);']
                comp = [f"--btn-pri-bg: {'var(--color-ink)' if bt['primary'] == 'ink' else 'var(--color-accent-ink)'};",
                      f"--btn-pri-fg: {'var(--color-surface)' if bt['primary'] == 'ink' else bt['primary-label']};", "--btn-on-accent: #FFFFFF;",
                      f"--btn-sec-bg: {'transparent' if bt['secondary'] == 'transparent' else 'var(--color-' + bt['secondary'] + ')'};",
                      f"--btn-sec-fg: var(--color-{bt['secondary-label']});", f"--btn-sec-ring: {bt['secondary-ring']};",
                      f"--btn-ok: {bt.get('ok', 'var(--color-ink-2)')};",
                      f"--tab-pill: {tb['pill']};", f"--tab-filter: {tb['filter']};", f"--tab-shadow: {tb['shadow']};",
                      f"--tab-label: {tb['label']};", f"--tab-cur-bg: {'var(--color-accent-soft)' if tb['current-bg'] == 'soft' else tb['current-bg']};",
                      "--navc: var(--color-accent-ink);",
                      f"--tab-cur-label: {tb['current-label']};", f"--tab-cur-icon: {tb['current-icon']};",
                      "--look-sheet: var(--color-surface);",
                      f"--tick-stroke: {tk['stroke']};"]
                done = lambda v: 'var(--color-graphic)' if v == 'accent' else ('var(--color-ink)' if v == 'ink' else v)
                comp += [f"--tick-{k}: {done(tk[v])};" for k, v in (('done-fill', 'done-fill'), ('done-stroke', 'done-stroke'), ('check', 'check'))]
                comp += btn_set(lk, 'light', bt)
                b += [f"--tick-radius: {'50%' if tk['shape'] == 'circle' else '6px'};"]
            sel = (f'[data-look="{lk}"], [data-look="{lk}"] [data-theme="light"]' if th == 'light'
                   else f'[data-look="{lk}"] [data-theme="dark"], [data-look="{lk}"][data-theme="dark"]')
            L.append(sel + ' {\n  ' + '\n  '.join(b) + '\n}')
            if th == 'light':
                # app- and theme-dependent component values, re-declared on every data-app / data-theme scope
                L.append(f'[data-look="{lk}"], [data-look="{lk}"] [data-app], [data-look="{lk}"] [data-theme="light"], [data-look="{lk}"] [data-theme="light"] [data-app], [data-look="{lk}"][data-theme="dark"] [data-theme="light"], [data-look="{lk}"][data-theme="dark"] [data-theme="light"] [data-app] {{\n  ' + '\n  '.join(comp) + '\n}')
            else:
                dk = ['--btn-pri-bg: var(--color-button);', '--btn-pri-fg: var(--color-on-button);', '--btn-on-accent: var(--color-on-button);',
                      '--btn-sec-bg: var(--color-fill);', '--btn-sec-fg: var(--color-ink);',
                      f"--btn-sec-ring: {'inset 0 0 0 1.5px var(--color-line-strong)' if bt['secondary'] == 'transparent' else 'none'};",
                      '--btn-ok: var(--color-ink-2);', '--tab-pill: color-mix(in srgb, var(--color-surface) 88%, #000);',
                      '--tab-shadow: 0 0 0 1px var(--color-line), 0 10px 30px -10px rgba(0,0,0,.6);', '--tab-label: var(--color-ink-2);',
                      '--tab-cur-bg: var(--color-accent-soft);', '--tab-cur-label: var(--color-accent-ink);', '--tab-cur-icon: var(--color-accent-ink);',
                      '--navc: var(--color-accent-ink);', '--look-sheet: var(--color-surface);', '--tick-stroke: var(--color-line-strong);',
                      '--tick-done-fill: var(--color-graphic);', '--tick-done-stroke: var(--color-graphic);', '--tick-check: var(--color-on-button);',
                      '--look-card-shadow: 0 0 0 1px var(--color-line);', '--look-card-border: 0;', '--shadow-1: var(--look-card-shadow);']
                dk += btn_set(lk, 'dark', bt)
                L.append(f'[data-look="{lk}"] [data-theme="dark"], [data-look="{lk}"][data-theme="dark"], [data-look="{lk}"] [data-theme="dark"] [data-app], [data-look="{lk}"][data-theme="dark"] [data-app] {{\n  ' + '\n  '.join(dk) + '\n}')
        # Increase contrast inside the look: secondary text and lines move toward ink, accents use their ink
        c = look_theme(lk, 'light')
        m = [f"--color-ink-2: {mix(c['ink-2'], c['ink'], 0.55)};", f"--color-ink-3: {mix(c['ink-2'], c['ink'], 0.4)};",
             f"--color-line: {mix(c['line'], c['ink'], 0.35)};", f"--color-line-strong: {mix(c['line-strong'], c['ink'], 0.4)};"]
        for key, _ in items(get('color.app')):
            a = look_app(lk, key, 'light')
            m.append(f"--app-{key}-accent: {a['ink']}; --app-{key}-graphic: {a['ink']};")
        body = f'[data-look="{lk}"], [data-look="{lk}"] [data-theme="light"] {{\n    ' + '\n    '.join(m) + '\n  }'
        L.append('@media (prefers-contrast: more) {\n  ' + body + '\n}')
        L.append(body.replace(f'[data-look="{lk}"], [data-look="{lk}"] [data-theme="light"]',
                              f'[data-contrast="more"][data-look="{lk}"], [data-look="{lk}"] [data-contrast="more"]').replace('\n    ', '\n  ').replace('\n  }', '\n}'))
        # The same in the dark scope, with the look's dark values. Without these the light ones above (as specific as the look's dark
        # block, and written after it) put dark secondary text on a dark surface.
        c = look_theme(lk, 'dark')
        m = [f"--color-ink-2: {mix(c['ink-2'], c['ink'], 0.55)};", f"--color-ink-3: {mix(c['ink-2'], c['ink'], 0.4)};",
             f"--color-line: {mix(c['line'], c['ink'], 0.35)};", f"--color-line-strong: {mix(c['line-strong'], c['ink'], 0.4)};"]
        for key, _ in items(get('color.app')):
            a = look_app(lk, key, 'dark')
            m.append(f"--app-{key}-accent: {a['ink']}; --app-{key}-graphic: {a['ink']};")
        L.append('@media (prefers-contrast: more) {\n  ' + f'[data-look="{lk}"] [data-theme="dark"], [data-look="{lk}"][data-theme="dark"]' + ' {\n    ' + '\n    '.join(m) + '\n  }\n}')
        L.append(f'[data-contrast="more"][data-look="{lk}"][data-theme="dark"], [data-contrast="more"][data-look="{lk}"] [data-theme="dark"], '
                 f'[data-look="{lk}"] [data-contrast="more"][data-theme="dark"], [data-look="{lk}"][data-theme="dark"] [data-contrast="more"]' + ' {\n  ' + '\n  '.join(m) + '\n}')
    return '\n'.join(L) + '\n'


def looks_md(rows):
    out = ['', '## Looks (themes)', '',
           'Quiet precision (default), Almanac and Daylight, measured from `design/tokens.json` `look`. Every pair passes.', '']
    for lk in LOOKS:
        r = rows[lk]
        worst = sorted(r, key=lambda x: x[3] / x[4])[:6]
        out += [f"### {get('look.' + lk + '.name')}", '', f'{len(r)} pairs measured. Closest to the target:', '',
                '| Pair | Colours | Ratio | Target |', '|---|---|--:|--:|']
        out += [f'| {w} | {fg} on {bg} | **{x:.2f}** | {n} |' for w, fg, bg, x, n in worst]
        out += ['', '| App | accent | ink (text, primary button) | graphic (rings, bars) | soft |', '|---|---|---|---|---|']
        for key, app in items(get('color.app')):
            a = look_app(lk, key, 'light')
            out.append(f"| {app['name']} | {a['accent']} | {a['ink']} | {a['graphic']} | {a['soft']} |")
        t = look_app(lk, 'training', 'dark')
        out += ['', f"Training dark: background {look_theme(lk, 'dark')['bg']}, accent {t['accent']}, label on it {t['on-button']}.", '']
    return '\n'.join(out)


# ---------- css ----------
def px(n):
    return f'{n}px' if n else '0'


def rem(n):
    return f'{round(n / 16, 4)}rem'


def build_css():
    L = ['/* Generated by tools/design/build_tokens.py from design/tokens.json. Do not edit by hand. */']
    root = []
    for k, v in items(get('color.neutral')):
        root.append(f'--color-neutral-{k}: {v};')
    for k, v in items(get('color.night')):
        root.append(f'--color-night-{k}: {v};')
    for k, v in items(get('color.wren')):
        root.append(f'--color-wren-{k}: {v};')
    fam = lambda xs: ', '.join(f'"{x}"' if ' ' in x else x for x in xs)
    root += [f"--font-sans: {fam(get('font.family.sans'))};", f"--font-mono: {fam(get('font.family.mono'))};"]
    for k, v in items(get('font.weight')):
        root.append(f'--font-weight-{k}: {v};')
    root.append('--text-scale: 1;')
    for k, s in items(get('type.style')):
        root += [f"--type-{k}-size: calc({rem(s['size'])} * var(--text-scale));",
                 f"--type-{k}-line: {round(s['line'] / s['size'], 4)};",
                 f"--type-{k}-weight: {s['weight']};", f"--type-{k}-tracking: {s['tracking']}em;"]
    root.append(f"--type-min-size: calc({rem(get('type.min-size'))} * var(--text-scale));")
    for k, v in items(get('type.print')):
        root.append(f'--print-{k}: {v};')
    for k, v in items(get('space')):
        root.append(f'--space-{k}: {px(v)};')
    for k, v in items(get('radius')):
        root.append(f'--radius-{k}: {px(v)};')
    for k, v in items(get('ring')):
        root.append(f'--ring-{k}: {px(v)};')
    for k, v in items(get('motion.duration')):
        root.append(f'--motion-{k}: {v}ms;')
    for k, v in items(get('motion.easing')):
        root.append(f'--ease-{k}: {v};')
    root.append(f"--motion-distance: {get('motion.distance')};")
    for k, v in items(get('breakpoint')):
        root.append(f"--bp-{k}-min: {v['min']}px;")
    for k, v in items(get('layout')):
        if isinstance(v, dict):
            continue
        root.append(f'--layout-{k}: {px(v)};')
    root += [f"--touch-min: {px(get('touch.min'))};", f"--touch-comfortable: {px(get('touch.comfortable'))};"]
    for k, v in items(get('control')):
        root.append(f'--control-{k}: {px(v)};')
    for k, v in items(get('safe-area')):
        root.append(f'--safe-{k}: {v};')
    for k, v in items(get('z')):
        root.append(f'--z-{k}: {v};')
    for k, v in items(get('widget')):
        root += [f"--widget-{k}-cols: {v['cols']};", f"--widget-{k}-rows: {v['rows']};"]
    L.append(':root {\n  ' + '\n  '.join(root) + '\n}')

    def app_line(key, colours):
        return ' '.join(f'--app-{key}-{part}: {v};' for part, v in colours.items())

    def theme_block(th):
        b = [f'color-scheme: only {th};']  # 'only' opts out of browser auto-dark (Chrome Android, Samsung), which re-colours fills but not labels
        for k, v in items(get('color.theme.' + th)):
            b.append(f'--color-{k}: {val(v)};')
        for k, v in items(get('shadow.' + th)):
            b.append(f'--shadow-{k}: {v};')
        g = get('glass.' + th)
        b.append(f"--glass-tint: {round(g['tint'] * 100)}%; --glass-highlight: {g['highlight']}; "
                 f"--glass-edge: {g['edge']}; --glass-shadow: {g['shadow']};")
        for key, app in items(get('color.app')):
            b.append(app_line(key, app_colours(app, th)))
        b.append(' '.join(f'--color-list-{k}: {v};' for k, v in items(get('color.list.' + th))))
        b.append(' '.join(f'--ink-{k}: {v};' for k, v in items(get('color.draw.' + th))))
        for key, n in note_colours(th):
            b.append(' '.join(f'--note-{key}-{part}: {v};' for part, v in n.items()))
        return b

    def more_block(th):
        b = [f'--color-{k}: {v};' for k, v in get('contrast-more.' + th).items()]
        b.append(f"--glass-tint: {round(get('glass.contrast-tint') * 100)}%;")
        for key, app in items(get('color.app')):
            full = app_colours(app, th + '-more')
            b.append(app_line(key, {k: full[k] for k in ('accent', 'graphic', 'on-accent', 'button', 'on-button', 'hover', 'pressed')}))
        for key, n in note_colours(th + '-more'):
            b.append(f"--note-{key}-ink: {n['ink']}; --note-{key}-ink-2: {n['ink-2']};")
        return b

    L.append(':root, [data-theme="light"] {\n  ' + '\n  '.join(theme_block('light')) + '\n}')
    L.append('[data-theme="dark"] {\n  ' + '\n  '.join(theme_block('dark')) + '\n}')
    # Increase contrast (Apple) / prefers-contrast: more, and the in-app switch data-contrast="more"
    for sel_l, sel_d, wrap in ((':root, [data-theme="light"]', '[data-theme="dark"]', True),
                               ('[data-contrast="more"], [data-contrast="more"] [data-theme="light"]',
                                '[data-contrast="more"] [data-theme="dark"], [data-contrast="more"][data-theme="dark"]', False)):
        body = (sel_l + ' {\n    ' + '\n    '.join(more_block('light')) + '\n  }\n  ' +
                sel_d + ' {\n    ' + '\n    '.join(more_block('dark')) + '\n  }')
        L.append('@media (prefers-contrast: more) {\n  ' + body + '\n}' if wrap else '  ' + body)

    # size-dependent layout values (the shell sets data-size, L-1)
    sizes = ['compact', 'medium', 'expanded', 'large']
    for s in sizes:
        blur = get('glass.blur')['compact' if s == 'compact' else 'regular']
        b = [f"--layout-gutter: {px(get('layout.gutter')[s])};", f"--layout-app-bar: {px(get('layout.app-bar')[s])};",
             f"--glass-filter: saturate({get('glass.saturate')}) blur({blur}px);",
             f"--grid-columns: {get('grid.columns')[s]};", f"--grid-gap: {px(get('grid.gap')[s])};"]
        if s == 'compact':  # re-declare base sizes so a compact frame inside a large page is right
            for k, _ in items(get('type.expanded')):
                o = get('type.style')[k]
                b += [f"--type-{k}-size: calc({rem(o['size'])} * var(--text-scale));",
                      f"--type-{k}-line: {round(o['line'] / o['size'], 4)};"]
        if s in ('expanded', 'large'):
            for k, o in items(get('type.expanded')):
                b += [f"--type-{k}-size: calc({rem(o['size'])} * var(--text-scale));",
                      f"--type-{k}-line: {round(o['line'] / o['size'], 4)};"]
        sel = ':root, [data-size="compact"]' if s == 'compact' else f'[data-size="{s}"]'
        L.append(sel + ' {\n  ' + '\n  '.join(b) + '\n}')

    L.append(f'[data-text-size="large"] {{\n  --text-scale: {get("type.larger-text")};\n}}')

    # the open app's accent (U-4); Today is the default. The accent mixes (color.accent-mix) sit in the same blocks, so they follow the app
    mixes = ' '.join(f'--color-{k}: {v};' for g in ('color.accent-mix', 'color.mix') for k, v in items(get(g)))
    acc = []
    for key, _ in items(get('color.app')):
        acc.append(f'[data-app="{key}"] {{ --color-accent: var(--app-{key}-accent); '
                   f'--color-on-accent: var(--app-{key}-on-accent); --color-accent-ink: var(--app-{key}-ink); '
                   f'--color-accent-soft: var(--app-{key}-soft); --color-accent-hover: var(--app-{key}-hover); '
                   f'--color-accent-pressed: var(--app-{key}-pressed); --color-button: var(--app-{key}-button); '
                   f'--color-on-button: var(--app-{key}-on-button); --color-graphic: var(--app-{key}-graphic); {mixes} }}')
    L.append(':root { --color-accent: var(--app-today-accent); --color-on-accent: var(--app-today-on-accent); '
             '--color-accent-ink: var(--app-today-ink); --color-accent-soft: var(--app-today-soft); '
             '--color-accent-hover: var(--app-today-hover); --color-accent-pressed: var(--app-today-pressed); '
             '--color-button: var(--app-today-button); --color-on-button: var(--app-today-on-button); '
             f'--color-graphic: var(--app-today-graphic); {mixes} }}')
    L += acc
    # text inside a Post-it takes that colour's ink; the card sets its own background (var(--note-<colour>-bg))
    for key, _ in items(get('color.note.light')):
        L.append(f'[data-note="{key}"] {{ --color-ink: var(--note-{key}-ink); --color-ink-2: var(--note-{key}-ink-2); --color-ink-3: var(--note-{key}-ink-2); }}')

    red = get('motion.reduced')
    rb = [f'--motion-{k}: {v}ms;' for k, v in items(red['duration'])] + [f"--motion-distance: {red['distance']};"]
    L.append('@media (prefers-reduced-motion: reduce) {\n  :root {\n    ' + '\n    '.join(rb) + '\n  }\n}')
    solid = ':root, [data-theme], [data-size] { --glass-tint: 100%; --glass-filter: none; }'
    L.append('/* glass falls back to the solid tint: no backdrop-filter, Reduce transparency, or the in-app setting */')
    L.append('@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {\n  ' + solid + '\n}')
    L.append('@media (prefers-reduced-transparency: reduce) {\n  ' + solid + '\n}')
    L.append(solid.replace(':root, [data-theme], [data-size]', '[data-transparency="reduce"], [data-transparency="reduce"] [data-theme], [data-transparency="reduce"] [data-size]'))
    return '\n'.join(L) + '\n' + looks_css()


def splice(path, start, end, text):
    if not path.exists():
        return False
    s = path.read_text()
    i, j = s.find(start), s.find(end)
    if i < 0 or j < 0:
        return False
    path.write_text(s[:i + len(start)] + '\n' + text + s[j:])
    return True


SKY_JS = ROOT / 'design/kit/sky.js'


def build_sky_js():
    """design/kit/sky.js: the Daylight look's sky palettes (look.daylight.sky) and the two colours an app's own sky is mixed
    with, as a module features/today/sky.js imports, so the sky has one source (rule U-2, 2026-12-22)."""
    sky = json.dumps(get('look.daylight.sky'), separators=(',', ':'))
    mix = json.dumps({'black': '#000000', 'white': '#FFFFFF', 'fallback': get('look.daylight.app.today.ink')})   # fallback: Today's own ink
    return ('/* Generated by tools/design/build_tokens.py from design/tokens.json (look.daylight.sky). Do not edit by hand. */\n'
            f'export const SKY = {sky};\n'
            '// an app\'s own sky is its ink mixed toward black and white; fallback is the ink used when the app has none\n'
            f'export const SKY_MIX = {mix};\n')


def main():
    rows, apps, fails = measure()
    glass, gfails = glass_measure()
    lrows, lfails = look_measure()
    fails += gfails + lfails
    if '--check' not in sys.argv:
        css = build_css()
        CSS.write_text(css)
        print('wrote', CSS.relative_to(ROOT), f'({len(css.splitlines())} lines)')
        sky = build_sky_js()
        if not SKY_JS.exists() or SKY_JS.read_text() != sky:
            SKY_JS.write_text(sky)
            print('wrote', SKY_JS.relative_to(ROOT))
        if splice(DOC, '<!-- contrast:start -->', '<!-- contrast:end -->', contrast_md(rows, apps, glass) + looks_md(lrows)):
            print('updated contrast table in', DOC.relative_to(ROOT))
        skin = LOOKS_CSS.read_text() if LOOKS_CSS.exists() else ''
        for page in PAGES:
            if splice(page, '/* tokens:start */', '/* tokens:end */', css):
                print('updated inline tokens in', page.relative_to(ROOT))
            if skin and splice(page, '/* looks:start */', '/* looks:end */', skin):
                print('updated inline look skins in', page.relative_to(ROOT))
    n = sum(len(r) for r in rows.values()) + sum(len(a) * len(APP_PAIRS) for a in apps.values())
    n += len(glass) * len(get('glass.text')) * 2 + sum(len(r) for r in lrows.values())
    print(f'contrast: {n} pairs measured, {len(fails)} below target')
    for th, (t, need, w) in glass.items():
        print(f'glass {th}: tint {t:.2f} (needs >= {need:.2f}); worst {w[0]:.2f} ({w[1]} over {w[2]})')
    for f in fails:
        print('  FAIL', f)
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
