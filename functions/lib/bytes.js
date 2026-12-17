'use strict';
// Bytes that arrive as base64 in a callable: decode strictly, then check what the bytes really are (the claimed type is never trusted).
const { fail } = require('./errors');
const B64 = /^[A-Za-z0-9+/]+={0,2}$/;
// Strict decode: no data: prefix, no whitespace, right padding. Throws input.invalid; input.tooLarge past `max` decoded bytes (checked from the text length first, before any allocation).
function decode(text, max) {
  if (typeof text !== 'string' || !text.length) fail('input.invalid');
  if (Math.floor((text.length * 3) / 4) > max + 3) fail('input.tooLarge');
  if (text.length % 4 !== 0 || !B64.test(text)) fail('input.invalid');
  const buf = Buffer.from(text, 'base64'); if (buf.length > max) fail('input.tooLarge'); if (!buf.length) fail('input.invalid'); return buf;
}
const starts = (b, sig, at = 0) => b.length >= at + sig.length && sig.every((x, i) => b[at + i] === x);
const ascii = (b, at, s) => b.length >= at + s.length && b.toString('latin1', at, at + s.length) === s;
// type -> does the content look like it? (images, pdf, plain text, and the audio containers the speech service accepts)
const SNIFF = {
  'image/jpeg': (b) => starts(b, [0xff, 0xd8, 0xff]),
  'image/png': (b) => starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/webp': (b) => ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP'),
  'application/pdf': (b) => ascii(b, 0, '%PDF-'),
  'text/plain': (b) => { if (b.includes(0)) return false; try { new TextDecoder('utf-8', { fatal: true }).decode(b); return true; } catch { return false; } },
  'audio/webm': (b) => starts(b, [0x1a, 0x45, 0xdf, 0xa3]),
  'audio/ogg': (b) => ascii(b, 0, 'OggS'),
  'audio/wav': (b) => ascii(b, 0, 'RIFF') && ascii(b, 8, 'WAVE'),
  'audio/mpeg': (b) => ascii(b, 0, 'ID3') || (b.length > 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0),
  'audio/flac': (b) => ascii(b, 0, 'fLaC'),
  'audio/mp4': (b) => ascii(b, 4, 'ftyp'),
};
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf', 'text/plain': 'txt', 'audio/webm': 'webm', 'audio/ogg': 'ogg', 'audio/wav': 'wav', 'audio/mpeg': 'mp3', 'audio/flac': 'flac', 'audio/mp4': 'm4a' };
const ALIAS = { 'audio/x-wav': 'audio/wav', 'audio/wave': 'audio/wav', 'audio/mp3': 'audio/mpeg', 'audio/x-m4a': 'audio/mp4', 'audio/m4a': 'audio/mp4', 'video/webm': 'audio/webm', 'video/mp4': 'audio/mp4', 'image/jpg': 'image/jpeg' };
const norm = (t) => { const x = String(t || '').toLowerCase().split(';')[0].trim(); return ALIAS[x] || x; };
const looksLike = (type, buf) => !!(SNIFF[type] && SNIFF[type](buf));
const sniffType = (buf, among) => among.find((t) => looksLike(t, buf)) || null;
module.exports = { decode, looksLike, sniffType, norm, EXT };
