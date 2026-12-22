#!/usr/bin/env python3
"""Collects every t('...') / tr('...') literal in features/calendar/*.js and engines/calendar/*.js, and the server-call messages, into engines/calendar/strings-ui.js (key = the English text), so every word is in one place (CR-98).
Run (from the repo root): python3 features/calendar/make_strings.py   The words already in engines/calendar/strings.js are not repeated."""
import re, glob, json, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
found = {}
for f in sorted(glob.glob(os.path.join(root, 'features/calendar/*.js')) + [x for x in glob.glob(os.path.join(root, 'engines/calendar/*.js')) if not os.path.basename(x).startswith('strings')]):
    s = open(f).read()
    for m in re.finditer(r"\b(?:t|tr)\('((?:[^'\\]|\\.)*)'", s):
        k = m.group(1).encode().decode('unicode_escape') if '\\' in m.group(1) else m.group(1)
        k = m.group(1).replace("\\'", "'").replace('\\n', '\n').replace('\\u00b7', '\u00b7').replace('\\u201c', '\u201c').replace('\\u201d', '\u201d').replace('\\u00bd', '\u00bd').replace('\\u2019', '\u2019')
        found[k] = k
# the messages of the server calls are passed to t() as variables
for f, start in (('call.js', 'export const MESSAGES = {'), ('adapters.js', 'export const FALLBACKS = {')):
    s = open(os.path.join(root, 'engines/calendar', f)).read(); block = s[s.index(start):]; block = block[:block.index('\n};')]
    for m in re.finditer(r"'((?:[^'\\]|\\.){12,})'", block): k = m.group(1).replace("\\'", "'").replace('\\u2019', '\u2019'); found[k] = k
extra = ['Events','To-Do tasks','Schedule routines','Bills and due days','Holidays','Subscribed calendars','Busy times','Month','Week','Day','List','Going','Maybe','Can\u2019t go','Not started','Started','Half way','Done','Event','Meeting','Trip','Flight','Meal','Appointment','Block','Deadline','Everyone','Never','Every day','Every week','Every month','Every year','None','At the start','5 min before','15 min before','Default','Blue','Red','Green','Brown','Purple','Amber','10 min before','30 min before','1 hour before','1 day before','Events and meetings','Birthdays and yearly days','Tasks from To-Do','Chores','Routine blocks from Schedule','Public holidays','Subscribed calendars','Deadlines and bills','Other calendars busy times','Dim what has passed','Before it is due','Make a packing list','Open your training plan','Public holidays','Subscribed calendars','Other calendars','Pictures and plain words','Travel time','Weather on the day','Alerts when the app is closed','Invitations by email','Bookable times','Private subscribe link','Public holiday','Paused for the holiday']
for k in extra: found[k] = k
out = ['// Every word the Calendar screens show that is not in strings.js, in one place, ready to translate (CR-98). The key is the English text. Made by features/calendar/make_strings.py.', 'export const UI_STRINGS = {']
line = '  '
for k in sorted(found):
    e = json.dumps(k, ensure_ascii=False) + ': ' + json.dumps(found[k], ensure_ascii=False) + ', '
    if len(line) + len(e) > 230: out.append(line.rstrip()); line = '  '
    line += e
out.append(line.rstrip())
out.append('};')
open(os.path.join(root, 'engines/calendar/strings-ui.js'), 'w').write('\n'.join(out) + '\n')
print(len(found), 'strings')
