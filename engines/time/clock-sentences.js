// Every time of day inside a sentence ("Next at 12:30", "until 07:30", "by 6:00 PM") written the one way (clock-text.js). Kept apart from
// clock-text.js so a widget's first paint does not carry it. Clock readings with seconds ("12:30:15") and plain numbers stay as they are.
import { clockText } from './clock-text.js';
export const timesInText = (text, opt = {}) => String(text == null ? '' : text)
  .replace(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s?([AaPp])\.?\s?[Mm]\b\.?/g, (m) => clockText(m, opt) || m)
  .replace(/(^|[^\d:])([01]?\d|2[0-3]):([0-5]\d)(?![\d:]|\s?[AaPp]\.?\s?[Mm]\b)/g, (m, pre, h, mi) => pre + (clockText(h + ':' + mi, opt) || h + ':' + mi));
