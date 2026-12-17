// Made-up phrases for the parser golden tests: every form the live parser documents, mixes, typos, and words that must stay in the title.
export const PHRASES = [
  // plain, lead words, filler
  'buy milk', 'Buy milk', 'remember to buy milk', "don't forget to call mum", 'i need to renew the passport', 'please book the dentist', 'remind me to water the plants', 'note to self: check tyres', 'pay rent', 'Pay rent for anusha at 4.00pm tomorrow! dont forget! it is urgent',
  // days
  'call dad today', 'call dad tomorrow', 'call dad tmrw', 'call dad tomorow', 'call dad tomorrrow', 'call dad day after tomorrow', 'call dad the day after tmrw', 'call dad tonight', 'call dad 2day', 'ship parcel friday', 'ship parcel on friday', 'ship parcel next friday', 'ship parcel this friday',
  'ship parcel coming monday', 'ship parcel mon', 'ship parcel tues', 'ship parcel weds', 'ship parcel thurs', 'ship parcel sat', 'ship parcel sunday', 'plan trip this weekend', 'plan trip next weekend', 'plan trip weekend', 'review notes next week', 'review notes next month', 'review notes this week',
  'send report end of week', 'send report eow', 'send report by the end of the week', 'send report end of month', 'send report eom', 'send report by eom', 'finish taxes in 3 days', 'finish taxes in two weeks', 'finish taxes in a month', 'finish taxes in a couple of days', 'finish taxes in a few weeks', 'finish taxes in 1 day',
  'party on the 15th', 'party 15th', 'party on 3rd', 'party nov 15', 'party november 15th', 'party 15 nov', 'party 15th of november', 'party 11/20', 'party 11-15-2026', 'party 3/4/27', 'party 12/31', 'party 2/29', 'party 2/30', 'party dec 31', 'party jan 1', 'party feb 29', 'party mar 8', 'party 31st', 'party 1st',
  // times
  'standup at 9am', 'standup 9am', 'standup at 9:30am', 'standup at 9.30 am', 'standup at 4pm', 'standup at 12pm', 'standup at 12am', 'standup at 16:00', 'standup 16:30', 'standup at 4', 'standup at 8', 'standup at 11', 'standup at 12', 'standup at 7', 'standup by 5pm', 'standup before 5pm', 'standup after 5pm', 'standup until 5pm', 'standup till 6',
  'lunch at noon', 'lunch by noon', 'lunch midday', 'lunch at midnight', 'submit by midnight', 'meeting this morning', 'meeting in the afternoon', 'meeting this evening', 'meeting eod', 'meeting by cob', 'meeting end of day', 'meeting close of business',
  'call from 3 to 5pm', 'call 3-5pm', 'call between 3 and 5pm', 'call from 10 to 11:30am', 'call 9am-10am', 'call 11pm-1am', 'call at 5 pm tomorrow', 'dentist tomorrow 3pm', 'dentist 3pm tomorrow', 'dentist friday at 10:15', 'dentist on fri at 2pm',
  // relative hours (zone and clock dependent)
  'stretch in 2 hours', 'stretch in 30 minutes', 'stretch in an hour', 'stretch in one hour', 'stretch in 90 mins', 'stretch in 5 hrs', 'stretch in three hours', 'stretch in 20 min',
  // priorities
  'fix door !1', 'fix door !2', 'fix door !3', 'fix door !!!', 'fix door! now!', 'fix door urgent', 'fix door asap', 'fix door a.s.a.p', 'fix door critical', 'fix door emergency', 'fix door immediately', 'fix door right away', 'fix door high priority', 'fix door top priority', 'fix door p1', 'fix door very important', 'fix door important', 'fix door must', 'fix door medium priority', "fix door don't forget", 'fix door dont forget',
  'fix door low priority', 'fix door whenever', 'fix door no rush', 'fix door someday', 'fix door eventually', 'fix door low priority tomorrow',
  // estimates
  'write report ~30m', 'write report ~2h', 'write report ~1.5h', 'write report for 2 hours', 'write report takes 20 min', 'write report about 45 minutes', 'write report for an hour', 'write report roughly 30 mins',
  // repeats
  'water plants every day', 'water plants daily', 'water plants every week', 'water plants weekly', 'water plants every month', 'water plants monthly', 'water plants weekdays', 'water plants every weekday', 'water plants every 3 days', 'water plants every 2 weeks', 'water plants every 2 months', 'water plants every other day', 'water plants every other week', 'water plants every other month',
  'water plants biweekly', 'water plants fortnightly', 'water plants every monday', 'water plants every friday at 6pm', 'water plants every sunday', 'water plants mon-fri', 'water plants monday to friday', 'water plants each day', 'water plants everyday',
  // start
  'plan garden start friday', 'plan garden starting tomorrow', 'plan garden begin 11/20', 'plan garden from monday', 'plan garden start next week due dec 30',
  // codes
  'call jo #home', 'call jo #shared', 'call jo @phone', 'call jo @phone @urgent', 'call jo #errands @call !', 'call jo #home @phone !2 tomorrow 6pm', 'call jo in the home list', 'call jo to the errands list', 'call jo #unknown', 'call jo #Home',
  // people
  'call plumber for anusha', 'call plumber for me', 'call plumber for myself', 'call plumber assign to anusha', 'call plumber assigned to bhargav', 'give it to anusha call plumber', 'hand this to anu call plumber', 'send it over to anusha call plumber', 'ask anusha to call the plumber', 'tell bhargav to pay rent', 'remind anu about the parcel',
  'anusha should pay rent', 'anusha will buy milk', 'anusha needs to book flights', 'bhargu to renew passport', 'pay rent done by anusha', 'pay rent to be done by bhargav', 'pay rent handled by anusha', 'pay rent @anusha', 'pay rent @bharg', 'pay rent by anusha', 'pay rent owner anusha', 'pay rent shared', 'pay rent together', 'pay rent both of us', 'pay rent for us', 'pay rent for both', 'pay rent for everyone',
  'ask anusha about the parcel', 'let anusha know about dinner', 'get bhargav to fix the tap friday 5pm', 'anusha: buy rice', 'call anusha tomorrow', 'dinner with anusha friday', 'surprise for anusha', 'gift for bhargav on dec 24',
  // combos
  'Call the plumber Thursday at 4', 'buy rice', 'Pay electricity bill by friday 5pm !2 #home', 'book flights for March ~1h @travel', 'Renew car insurance on the 15th every year', 'Gym tomorrow 6am every weekday', 'Pick up dry cleaning today before 6pm #errands',
  'Submit tax return by end of month urgent', 'Email report to anusha tomorrow morning', 'Water the plants every other day at 8am ~10m', 'Take out bins thursday night', 'Mum birthday call on 3/14 at 9am',
  // things that must stay in the title
  'read chapter 3', 'call 555 1234', 'buy 12 eggs', 'room 4 booking', 'meet at 7 elm street', 'version 2.1 release', 'top 10 list', 'fix the 5 bugs', 'a task with a very long title that goes on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on and on',
  '', '   ', '!', '#', '@', '...', 'to', 'tomorrow', 'friday', '4pm', 'urgent', '!3', 'at 4', 'every day',
];
// existing open tasks for the "after <task>" / "before <task>" order rules
export const TASKS = [{ id: 'a1', title: 'Book flights', done: false }, { id: 'a2', title: 'Renew passport', done: false }, { id: 'a3', title: 'Pack bags', done: false }, { id: 'a4', title: 'Done thing', done: true }, { id: 'a5', title: 'Pay', done: false }];
export const ORDER_PHRASES = ['Pack bags after book flights', 'Pack bags once book flights is done', 'Pack bags when the renew passport is finished', 'Pack bags following book flights', 'Pack bags as soon as book flights', 'Book flights before pack bags', 'Book flights ahead of renew passport', 'Pack bags after done thing', 'Pack bags after pay', 'Hotel after book flights tomorrow', 'Pack bags after flights'];
export const LISTS = [{ id: 'home', name: 'Home' }, { id: 'errands', name: 'Errands' }, { id: 'work', name: 'Work' }];
