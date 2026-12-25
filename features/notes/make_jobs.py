#!/usr/bin/env python3
"""Writes tools/test/jobs/notes-{s,m,l,wide,tall}.json: the Notes core jobs (design/widgets/notes.html job table, 19 jobs), real clicks and tap counts.
Run (from the repo root): python3 features/notes/make_jobs.py
Check: node tools/test/training-taps.js tools/test/jobs/notes-l.json --page "features/notes/dev.html?widgets=notes:L" --widths 390,820,1440
Typing and the Return key are not counted as taps (the tool's rule); focusing the field is not counted either."""
import json, os
W = '.widget[data-type="notes"] '
def c(sel, setup=False): return {"click": sel, **({"setup": True} if setup else {})}
def job(name, taps, daily, *steps): return {"name": name, "taps": taps, "daily": daily, "steps": list(steps)}
tail = [{"toast": True}]
ITEM = lambda: c(W + '.wl:not(.done) [data-act^="nt.item|"]')
def common(s):
    J = [job(f"{s}: tick an item", 1, True, c(W + '.wl:not(.done) [data-act^="nt.tick|"]'), {"expect": ".toast:has-text(\"Ticked\")"}, *tail),
         job(f"{s}: undo a tick from the toast", 2, True, c(W + '.wl:not(.done) [data-act^="nt.tick|"]'), c('.toast [data-act="undo"]'), {"expect": "Undone"})]
    return J
L = common('L') + [
  job("L: jot a note (note chip, type, Return)", 1, True, c(W + '.chip:has-text("Ideas"):not(:has-text("Gift"))'), {"type": [W + '[data-key^="jot-"]', "Call the plumber\n"]}, {"expect": "Added"}, *tail),
  job("L: start a checklist (type [ ] name, Return)", 0, True, {"type": [W + '[data-key^="jot-"]', "[ ] Camping trip\n"]}, {"expect": "New checklist"}, *tail),
  job("L: open another list (chip)", 1, True, c(W + '.chip:has-text("Gift ideas")'), {"expect": 'input[placeholder^="Add to Gift ideas"]'}),
  job("L: add an item (type, Return)", 0, True, {"type": [W + '[data-key^="jot-"]', "Sun hat\n"]}, {"expect": "Added"}, *tail),
  job("L: clear ticked", 1, True, c(W + '[data-act^="nt.clear|"]'), {"expect": "Cleared"}, *tail),
  job("L: untick all (item, Untick all)", 2, False, ITEM(), c('.sheet [data-act^="nt.untick|"]'), {"expect": "Unticked everything"}, *tail),
  job("L: edit an item's text (item, type)", 1, True, ITEM(), {"type": ['.sheet [data-chg^="nt.item|"]', " SPF50\n"]}, {"expect": "SPF50"}),
  job("L: delete an item, with Undo (item, delete)", 2, True, ITEM(), c('.sheet [data-act^="nt.idel|"]'), {"expect": "Deleted"}, *tail),
  job("L: indent an item (item, Indent)", 2, False, c(W + '.wl:not(.done) [data-act^="nt.item|"]:has-text("Sunscreen")'), c('.sheet [data-act^="nt.indent|"]'), {"expect": "Made a sub-item"}, *tail),
  job("L: move an item later (item, Move later)", 2, False, ITEM(), c('.sheet [data-act^="nt.move|"][data-act$="|1"]'), {"expect": "Moved down"}, *tail),
  job("L: give an item to a person (item, Sam)", 2, False, ITEM(), c('.sheet [data-act^="nt.whoset|"]:has-text("Sam")'), {"expect": "is for"}, *tail),
  job("L: make a list private (item, Only me)", 2, False, ITEM(), c('.sheet [data-act^="nt.shareset|"][data-act$="|me"]'), {"expect": "Now only you"}, *tail),
  job("L: set a due date and a reminder (item, Tomorrow, 9:00 on the day)", 3, False, ITEM(), c('.sheet [data-act^="nt.due|"]:has-text("Tomorrow")'), c('.sheet [data-act^="nt.rem|"]:has-text("on the day")'), {"expect": "Reminder at 9:00"}, *tail),
  job("L: rename a list (item, type in the title)", 1, False, ITEM(), {"fill": ['.sheet [data-in^="nt.title|"]', "Trip packing"]}, {"expect": "Trip packing"}),
  job("L: write a rich note (note chip, open it)", 2, False, c(W + '.chip:has-text("Ideas"):not(:has-text("Gift"))'), c(W + '.nw-note'), {"expect": ".sheet .nt-tools"}),
  job("L: write a heading and a checklist line by typing (note chip, open it, type)", 2, False, c(W + '.chip:has-text("Ideas"):not(:has-text("Gift"))'), c(W + '.nw-note'), {"type": [".sheet .nt-ed", "## Plan\n[ ] call the bank"]}, {"expect": ".sheet .nt-ed h2"}, {"expect": ".sheet .nt-ed ul.chk"}),
  job("L: make a line a checklist (note chip, open it, Checklist)", 3, False, c(W + '.chip:has-text("Ideas"):not(:has-text("Gift"))'), c(W + '.nw-note'), c('.sheet .nt-ed', setup=True), c('.sheet [data-fmt="checklist"]'), {"expect": ".sheet .nt-ed ul.chk"}),
  job("L: archive a list (item, Archive)", 2, False, ITEM(), c('.sheet [data-act^="nt.archive|"]'), {"expect": "Archived"}, *tail),
  job("L: delete a list, with Undo (item, Delete)", 2, False, ITEM(), c('.sheet [data-act^="nt.del|"]'), {"expect": "deleted"}, *tail),
  job("L: restore a deleted list (search, Deleted, Restore)", 3, False, c(W + '[data-act="nt.search"]'), c('.sheet [data-act="nt.tab|deleted"]'), c('.sheet [data-act^="nt.restore|"]'), {"expect": "is back"}, *tail),
  job("L: start from a starter (plus, Use)", 2, False, c(W + '.nw-new'), c('.sheet [data-act^="nt.tpl|s|"]'), {"expect": "New checklist"}, *tail),
  job("L: jot a new note (plus, type, Return)", 1, True, c(W + '.nw-new'), {"type": ['.sheet [data-key="quick"]', "Call the plumber\n"]}, {"expect": "New note"}, *tail),
  job("L: make a task from the list (Make a task, Add task)", 2, True, c(W + '[data-act^="nt.task|"]'), c('.sheet [data-form="nt.taskgo"] button[type="submit"]'), {"expect": "Made a task"}, *tail),
  job("L: search notes, lists and tasks (search, type)", 1, True, c(W + '[data-act="nt.search"]'), {"type": ['.sheet [data-in="nt.q"]', "pasta"]}, {"expect": ".sheet .row:has-text(\"Ideas\")"}),
  job("L: add a tag (item, type, Return)", 1, False, ITEM(), {"type": ['.sheet [data-form^="nt.tag|"] input', "travel\n"]}, {"expect": "Tagged"}, *tail),
  job("L: open today's note (more, Today's note)", 2, True, c(W + '[data-act="nt.menu|more|L"]'), c('.menu [data-act="nt.daily"]'), {"expect": ".sheet .nt-ed"}, {"expect": '.toast:has-text("Made today")'}, {"toast": True}),
  job("L: make a folder (more, Folders, type a name, Add)", 3, False, c(W + '[data-act="nt.menu|more|L"]'), c('.menu [data-act="nt.sheet|folders"]'), {"type": ['.sheet [aria-label="Name a new folder"]', "Home"]}, c('.sheet [data-form="nt.fold.new|"] button[type=submit]'), {"expect": '.toast:has-text("Made the folder Home")'}, {"toast": True}),
  {**job("L: file a note in a new folder (note chip, open it, More, Move to a folder, type a name, Move)", 5, False, c(W + '.chip:has-text("Ideas"):not(:has-text("Gift"))'), c(W + '.nw-note'), c('.sheet [data-act^="nt.sheet|more|"]'), c('.sheet [data-act^="nt.sheet|folderpick|"]'), {"type": ['.sheet [data-form^="nt.fold.newmove|"] input', "Home"]}, c('.sheet [data-form^="nt.fold.newmove|"] button[type=submit]'), {"expect": '.toast:has-text("to Home")'}), "once": True},
  {**job("L: make a smart folder (more, Folders, New smart folder, name, switch, Save)", 5, False, c(W + '[data-act="nt.menu|more|L"]'), c('.menu [data-act="nt.sheet|folders"]'), c('.sheet [data-act="nt.sheet|smart"]'), {"type": ['.sheet [aria-label="Name of the smart folder"]', "Left to buy"]}, c('.sheet [data-chg="nt.smart.f|left"]'), c('.sheet [data-act="nt.smart.save"]'), {"expect": '.toast:has-text("Made the smart folder")'}), "once": True},
  job("L: open the lock sheet (more, Locked notes)", 2, False, c(W + '[data-act="nt.menu|more|L"]'), c('.menu [data-act="nt.sheet|lock|"]'), {"expect": "Lock notes"}),
  job("L: open settings and automations (more, Notes settings)", 2, False, c(W + '[data-act="nt.menu|more|L"]'), c('.menu [data-act="nt.settings"]'), {"expect": "Automations"}),
]
M = common('M') + [job("M: add to the list (plus button)", 1, True, c(W + '[data-act^="nt.add|"]'), {"expect": ".sheet [data-key=\"add\"]"}), job("M: see what is left (no tap)", 0, True, {"expect": "left"})]
S = [job("S: see the list and what is left (no tap)", 0, True, {"expect": "left"}), job("S: tick the first item", 1, True, c(W + '.wl:not(.done) [data-act^="nt.tick|"]'), {"expect": ".toast:has-text(\"Ticked\")"}, *tail), job("S: open the list (title)", 1, True, c(W + '.nw-title'), {"expect": ".sheet"})]
Tl = common('Tall') + [job("Tall: see the other lists (no tap)", 0, True, {"expect": "Other lists"}), job("Tall: open another list (its name)", 1, True, c(W + '.nw-orow .nw-title'), {"expect": ".sheet"})]
Wd = common('Wide') + [job("Wide: see the other lists (no tap)", 0, True, {"expect": "Other lists"}), job("Wide: See all", 1, True, c(W + '[data-act="nt.all"]'), {"expect": '.sheet input[placeholder^="Search notes"]'}), job("Wide: add an item (type, Return)", 0, True, {"type": [W + '[data-key^="jot-"]', "Sun hat\n"]}, {"expect": "Added"}, *tail)]
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools', 'test', 'jobs')
# the full Notes page (#notes on the Today door; CEO 2026-12-24: phone and laptop). The door starts empty, so each job makes what it needs.
G = 'css=.nt-lap '
SH = '.sheet.wsheet:not(.is-leaving) '
OPEN = [{"wait": 3000}, {"expect": G.strip()}]          # the page loads after the first paint
MAKE = lambda kind, name: [*OPEN, c(G + f'[data-act="nt.lapnew|{kind}"]'), {"type": [SH + '[data-key="newname"]', name + "\n"]}]
PG = [job("Page: start a checklist (New checklist, name, Return)", 1, True, *MAKE('check', 'Picnic'), {"expect": G + '.ned [data-key="add"]'}),
  job("Page: start a checklist and add an item (New checklist, name, item)", 1, True, *MAKE('check', 'Picnic'), {"type": [G + '.ned [data-key="add"]', "Rug\n"]}, {"expect": G + '.ned :text("Rug")'}),
  job("Page: write a note (New note, name, Return)", 1, True, *MAKE('note', 'Ideas'), {"expect": G + '.ned .nt-ed'}),
  job("Page: Templates (tab)", 1, False, *OPEN, c(G + '[data-act="nt.laptab|templates"]'), {"expect": G + '.nl-body[data-mode="templates"]'}),
  {**job("Page: search (type)", 1, True, *MAKE('check', 'Picnic'), {"type": [G + '.nl-search input', "pic"]}, {"expect": G + '.nl-col :text("Picnic")'}), "minWidth": 701},
  {**job("Page: back to all notes and search (All notes, type)", 2, True, *MAKE('check', 'Picnic'), c(G + '[data-act="nt.lapdesel"]'), {"type": [G + '.nl-search input', "pic"]}, {"expect": G + '.nl-col :text("Picnic")'}), "maxWidth": 700},
  job("Page: Recently deleted (tab)", 1, False, *OPEN, c(G + '[data-act="nt.laptab|deleted"]'), {"expect": G + '.nl-body[data-mode="deleted"]'}),
  # the end of the sideways tab row on the phone: Archive and the settings gear stay reachable in one tap
  job("Page: Archive (tab)", 1, False, *OPEN, c(G + '[data-act="nt.laptab|archive"]'), {"expect": G + '.nl-tabs [aria-selected="true"][data-act="nt.laptab|archive"]'}),
  job("Page: Notes settings (the gear tab)", 1, False, *OPEN, c(G + '[data-act="nt.laptab|settings"]'), {"expect": G + '.nl-body[data-mode="settings"]'})]
out = {'notes-s': S, 'notes-m': M, 'notes-l': L, 'notes-wide': Wd, 'notes-tall': Tl}
out['notes-door'] = [{**j, 'keepHash': True} for j in PG]          # the runner keeps #notes when it resets the page
only = os.environ.get('ONLY')        # ONLY=notes-door writes that file alone
for n, j in out.items():
    if not only or n in only.split(','): json.dump(j, open(os.path.join(d, n + '.json'), 'w'), indent=1)
print('jobs written:', {n: len(j) for n, j in out.items()})
