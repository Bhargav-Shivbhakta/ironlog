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
    return rows, apps, fails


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


TITLES = {'light': 'Light theme (every app except Training)', 'dark': 'Dark theme (Training)',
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
    for k, v in items(get('space')):
        root.append(f'--space-{k}: {px(v)};')
    for k, v in items(get('radius')):
        root.append(f'--radius-{k}: {px(v)};')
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
        b = [f'color-scheme: {th};']
        for k, v in items(get('color.theme.' + th)):
            b.append(f'--color-{k}: {val(v)};')
        for k, v in items(get('shadow.' + th)):
            b.append(f'--shadow-{k}: {v};')
        g = get('glass.' + th)
        b.append(f"--glass-tint: {round(g['tint'] * 100)}%; --glass-highlight: {g['highlight']}; "
                 f"--glass-edge: {g['edge']}; --glass-shadow: {g['shadow']};")
        for key, app in items(get('color.app')):
            b.append(app_line(key, app_colours(app, th)))
        return b

    def more_block(th):
        b = [f'--color-{k}: {v};' for k, v in get('contrast-more.' + th).items()]
        b.append(f"--glass-tint: {round(get('glass.contrast-tint') * 100)}%;")
        for key, app in items(get('color.app')):
            full = app_colours(app, th + '-more')
            b.append(app_line(key, {k: full[k] for k in ('accent', 'graphic', 'on-accent', 'button', 'on-button', 'hover', 'pressed')}))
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

    # the open app's accent (U-4); Today is the default
    acc = []
    for key, _ in items(get('color.app')):
        acc.append(f'[data-app="{key}"] {{ --color-accent: var(--app-{key}-accent); '
                   f'--color-on-accent: var(--app-{key}-on-accent); --color-accent-ink: var(--app-{key}-ink); '
                   f'--color-accent-soft: var(--app-{key}-soft); --color-accent-hover: var(--app-{key}-hover); '
                   f'--color-accent-pressed: var(--app-{key}-pressed); --color-button: var(--app-{key}-button); '
                   f'--color-on-button: var(--app-{key}-on-button); --color-graphic: var(--app-{key}-graphic); }}')
    L.append(':root { --color-accent: var(--app-today-accent); --color-on-accent: var(--app-today-on-accent); '
             '--color-accent-ink: var(--app-today-ink); --color-accent-soft: var(--app-today-soft); '
             '--color-accent-hover: var(--app-today-hover); --color-accent-pressed: var(--app-today-pressed); '
             '--color-button: var(--app-today-button); --color-on-button: var(--app-today-on-button); '
             '--color-graphic: var(--app-today-graphic); }')
    L += acc

    red = get('motion.reduced')
    rb = [f'--motion-{k}: {v}ms;' for k, v in items(red['duration'])] + [f"--motion-distance: {red['distance']};"]
    L.append('@media (prefers-reduced-motion: reduce) {\n  :root {\n    ' + '\n    '.join(rb) + '\n  }\n}')
    solid = ':root, [data-theme], [data-size] { --glass-tint: 100%; --glass-filter: none; }'
    L.append('/* glass falls back to the solid tint: no backdrop-filter, Reduce transparency, or the in-app setting */')
    L.append('@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {\n  ' + solid + '\n}')
    L.append('@media (prefers-reduced-transparency: reduce) {\n  ' + solid + '\n}')
    L.append(solid.replace(':root, [data-theme], [data-size]', '[data-transparency="reduce"], [data-transparency="reduce"] [data-theme], [data-transparency="reduce"] [data-size]'))
    return '\n'.join(L) + '\n'


def splice(path, start, end, text):
    if not path.exists():
        return False
    s = path.read_text()
    i, j = s.find(start), s.find(end)
    if i < 0 or j < 0:
        return False
    path.write_text(s[:i + len(start)] + '\n' + text + s[j:])
    return True


def main():
    rows, apps, fails = measure()
    glass, gfails = glass_measure()
    fails += gfails
    if '--check' not in sys.argv:
        css = build_css()
        CSS.write_text(css)
        print('wrote', CSS.relative_to(ROOT), f'({len(css.splitlines())} lines)')
        if splice(DOC, '<!-- contrast:start -->', '<!-- contrast:end -->', contrast_md(rows, apps, glass)):
            print('updated contrast table in', DOC.relative_to(ROOT))
        for page in PAGES:
            if splice(page, '/* tokens:start */', '/* tokens:end */', css):
                print('updated inline tokens in', page.relative_to(ROOT))
    n = sum(len(r) for r in rows.values()) + sum(len(a) * len(APP_PAIRS) for a in apps.values())
    n += len(glass) * len(get('glass.text')) * 2
    print(f'contrast: {n} pairs measured, {len(fails)} below target')
    for th, (t, need, w) in glass.items():
        print(f'glass {th}: tint {t:.2f} (needs >= {need:.2f}); worst {w[0]:.2f} ({w[1]} over {w[2]})')
    for f in fails:
        print('  FAIL', f)
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
