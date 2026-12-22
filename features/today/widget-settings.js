// Every setting of every widget, from the old gear menus (design/today-mockup.html SET). [label] is a switch (on by default);
// [label, 'A|B|C'] is a choice (first is the default); [label, 'one value'] is a value that opens in the app. Stored per widget
// instance in the layout record (`settings`), so two copies of a widget keep their own. The widgets themselves read them (B3+).
const TF=['Time format','12 h|24 h'];
export const WIDGET_SETTINGS={
 schedule:[['Show','Routine blocks and events|Events only'],['Countdown on the current block'],['"Up next" line'],['Missed dot'],['Progress bar'],['Events and tasks under their block'],['Skin steps under their block'],['Diet meals under their block'],['"Anytime today" tasks'],['Calendar events'],['Tasks due today'],['Blocks whose time has passed'],['Ticked blocks'],TF,['Scroll to the current block']],
 upnext:[['From Schedule'],['From Calendar'],['From To-Do'],['From Training'],['Tap opens the item']],
 calendar:[['Whose calendar','Both|Me|Sam'],['Events and reminders'],['Tasks on the day they are due'],['Chores'],['"Next up" bar'],['Week strip'],['Dim events that have passed'],['Hide ticked items'],['Days ahead','3|7|14'],TF,['Add button']],
 todo:[['Show','Due today|All open tasks'],['A task with no day goes to','Today|Someday'],['Usual-task quick buttons'],['Order','Smart|Time|Priority'],['"Do this first" suggestion'],['Tasks with no date'],['Coming up'],['Waiting on something else'],['Given to the other person'],['Done today'],['Week load strip'],['Rows before "Show all"','3|5|8']],
 chores:[['How many to list','3|6|All'],['Summary chips'],['"I have" minutes picker'],['Move-to-later button'],['Room, minutes and status line'],['"Open Chores" link']],
 training:[['"This week" strip'],['"Open Training" link']],
 diet:[['Calorie ring and protein bar'],['Carbs, fat and meal count'],['Sugar and saturated fat bars'],['Next meal card'],['Meal list'],['Protein rescue'],['Pantry check'],['"Ate something else"'],['Last 7 days'],['Weekly flex bank'],['Eaten against burned'],['Streak and weekly score'],['"How did it sit" faces'],['Weight line'],['Ring centre','Left|Eaten|Percent'],TF,['Hide calories of meals not eaten yet'],['Meal reminders']],
 cook:[['Method under each recipe'],['"Open Diet" link']],
 water:[['Daily goal','2 L|2.5 L|3 L'],['Units','ml|fl oz'],['Button names and sizes','Glass 250 · Bottle 500 · Mug 300'],['Start drinking','7:00'],['Aim to finish by','21:00'],['Match drinks to my plan'],['Reminders'],['Notifications'],['Snooze minutes','10|15|30'],['Auto-plan hours','8|10|12'],['Repeat the plan every day'],['Pace line'],['Plan for the day'],['30-day chart'],['When you drink'],['Streak'],['Drinking animation'],['Tap again to undo']],
 skin:[['Program progress'],['Streak badge'],['Product under each step'],['How much to use'],['Wait timers'],['Hide steps once done'],['Next 7 nights'],['Last 28 days map'],['Product stock'],['Nightly tracking'],['Next review countdown'],['Routine reminders'],['Running-low nudge'],TF],
 grocery:[['Progress bar'],['Hide bought'],['Group by store'],['Budget line'],['"Open Grocery" link']],
 budget:[['Pace line'],['Top three categories'],['Who owes whom and Settle all'],['Add, Recent and Bills panel'],['Panel that opens first','Add|Recent|Bills'],['"Open Budget" link']],
 pledge:[['Which pledge','No sugar after 8 pm|Read 20 min'],['Week stamps'],['Prize line']],
 notes:[['Show','All|Notes|Lists'],['Order','Recent|A to Z|Created'],['Pinned first'],['Text size','Regular|Large'],['Columns','1|2'],['Formatting toolbar']],
 photos:[['Seconds per photo','5|3|8|15'],['Start playing on its own',null,false],['Shuffle',null,false],['Show','All|Favourites'],['Layout','Single|Grid'],['Photo fit','Fill|Fit|Stretch'],['When filling keep the','Centre|Top|Bottom'],['Buttons','Always|On tap|Never'],['Show captions'],['Tap a photo to enlarge']],
 clock:[['Alarms shown','2|3|All'],['Focus minutes','15|25|50']],
 insights:[['Diet'],['Training'],['Water'],['To-Do'],['Chores'],['Schedule'],['Week score']],
 ticks:[['Show','Both of us|Just mine'],['Show untick events']],
 quicklinks:[['Apps (up to 8)','Training, Diet, Chores, Grocery']],
 dayplan:[], roulette:[], outcal:[], brief:[]
};
