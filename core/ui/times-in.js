// Every time inside a sentence, for the screens (engines/time/clock-sentences.js with this device's settings). Apart from time-text.js so
// widgets' first paint stays small; load it where sentences are built from stored text (sheets, toasts).
import { timesInText } from '../../engines/time/clock-sentences.js';
import { timeOptions } from './time-text.js';
export const timesIn = (text) => timesInText(text, timeOptions());
