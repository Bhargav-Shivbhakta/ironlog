// A time of day the person TYPED, in either clock (lead 2026-12-23): "6:30 pm", "6.30pm", "6pm", "6:30 p.m.", "18:30", "18.30", "0930",
// "9:30". Returns the stored shape "HH:MM" (24-hour, as before), or null when it is not a time. Pure; the fields show the stored value back
// in the person's format (core/ui/time-text.js), so the field, its hint and what is saved always agree.
const RE = /^\s*(\d{1,2})(?:\s*[:.h]\s*([0-5]\d))?\s*(?:([ap])\.?\s*m?\.?)?\s*$/i, RE4 = /^\s*([01]\d|2[0-3])([0-5]\d)\s*$/;
export function typedTime(text) {
  const s = String(text == null ? '' : text).trim(); if (!s) return null;
  let h, mi; const four = RE4.exec(s);
  if (four) { h = +four[1]; mi = +four[2]; }
  else {
    const m = RE.exec(s); if (!m) return null;
    h = +m[1]; mi = m[2] == null ? 0 : +m[2]; const ap = m[3] && m[3].toLowerCase();
    if (ap) { if (h < 1 || h > 12) return null; h = (h % 12) + (ap === 'p' ? 12 : 0); }
    else if (h > 23 || m[2] == null) return null;          // "18" alone is not a time; "6 pm" is
  }
  return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
}
