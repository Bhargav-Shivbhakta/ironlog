'use strict';
// A small JSON-Schema subset validator (type, properties, required, additionalProperties (false, or a schema every extra field must meet), maxProperties, enum, min/max, maxLength, maxItems, items).
// The same schema objects are sent to the model as the tool's input_schema, so one definition checks input and output.
// `strip` mode drops unknown fields (door input: "unknown fields are dropped, not passed on").
function check(s, v, path, errs, strip) {
  const bad = (m) => errs.push(`${path || '$'}: ${m}`);
  let t = s.type; const nullOk = s.nullable || (Array.isArray(t) && t.includes('null'));
  if (Array.isArray(t)) t = t.find((x) => x !== 'null');
  if (v === undefined || v === null) { if (!nullOk) bad('missing'); return v; }
  if (s.enum && !s.enum.includes(v)) { bad('not allowed'); return v; }
  if (t === 'string') { if (typeof v !== 'string') bad('not a string'); else if (s.maxLength && v.length > s.maxLength) bad('too long'); else if (s.pattern && !new RegExp(s.pattern).test(v)) bad('bad format'); return v; }
  if (t === 'number' || t === 'integer') {
    if (typeof v !== 'number' || !Number.isFinite(v)) bad('not a number'); else if (t === 'integer' && !Number.isInteger(v)) bad('not an integer');
    else if ((s.minimum !== undefined && v < s.minimum) || (s.maximum !== undefined && v > s.maximum)) bad('out of range'); return v;
  }
  if (t === 'boolean') { if (typeof v !== 'boolean') bad('not a boolean'); return v; }
  if (t === 'array') {
    if (!Array.isArray(v)) { bad('not a list'); return v; }
    if (s.maxItems !== undefined && v.length > s.maxItems) bad('too many items');
    if (s.minItems !== undefined && v.length < s.minItems) bad('too few items');
    return v.map((x, i) => check(s.items || {}, x, `${path}[${i}]`, errs, strip));
  }
  if (t === 'object') {
    if (typeof v !== 'object' || Array.isArray(v)) { bad('not an object'); return v; }
    const props = s.properties || {}; const out = {}; const extra = s.additionalProperties && typeof s.additionalProperties === 'object' ? s.additionalProperties : null;
    if (s.maxProperties !== undefined && Object.keys(v).length > s.maxProperties) bad('too many fields');
    for (const r of s.required || []) { const ps = props[r] || {}; const ok = ps.nullable || (Array.isArray(ps.type) && ps.type.includes('null')); if (v[r] === undefined || (v[r] === null && !ok)) bad(`${r} missing`); }
    for (const [k, val] of Object.entries(v)) {
      if (k === '__proto__' || k === 'constructor') { bad('forbidden key'); continue; }
      if (props[k]) { if (val !== undefined) out[k] = check(props[k], val, `${path}.${k}`, errs, strip); } else if (extra) out[k] = check(extra, val, `${path}.${k}`, errs, strip); else if (strip) continue; else if (s.additionalProperties === false) bad(`${k} not allowed`); else out[k] = val;
    }
    return out;
  }
  if (!t) return v;
  bad('unknown schema type'); return v;
}
function validate(schema, value, { strip = false } = {}) {
  const errs = []; const out = check(schema, value, '', errs, strip);
  return { ok: errs.length === 0, errors: errs, value: out };
}
const bytesOf = (v) => Buffer.byteLength(JSON.stringify(v === undefined ? null : v));
module.exports = { validate, bytesOf };
