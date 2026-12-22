// Everything the widget does not need to draw itself: the sheets, the app screens (Today, Shelf, Photos, Insights, the player) and their laptop layout. One file, fetched
// when the first sheet or screen is opened. (One entry, not several: each extra entry splits the shared view code into more small files, which costs first-paint bytes.)
import * as A from './sheets-a.js';
import * as B from './sheets-b.js';
import * as PV from './progress-views.js';
export { A, B, PV };
export { screen } from './pages.js';
export { arrange } from './pages-lap.js';
