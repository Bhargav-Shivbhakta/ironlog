// Job step {noclip: sel}: every visible button under the selector shows all its words and none covers another. Returns the problems.
module.exports = (p, sel) => p.evaluate((s) => {
  const b = [...document.querySelectorAll(s + ' button')].filter((x) => x.offsetParent && !x.closest('[inert]')), out = b.filter((x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 1).map((x) => 'cut: ' + x.textContent.trim()), r = b.map((x) => x.getBoundingClientRect());
  for (let i = 0; i < r.length; i++) for (let k = i + 1; k < r.length; k++) if (r[i].left < r[k].right - 1 && r[k].left < r[i].right - 1 && r[i].top < r[k].bottom - 1 && r[k].top < r[i].bottom - 1) out.push('overlap: ' + b[i].textContent.trim() + ' / ' + b[k].textContent.trim());
  if (!b.length) out.push('no buttons at ' + s);
  return out;
}, sel);
