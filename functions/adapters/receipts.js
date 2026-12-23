'use strict';
// Receipt reading goes through the AI door's vision (task receipt.read, Home bundle, a photo counts as 3 calls). This wrapper adds what a money feature needs:
// the image is checked by its first bytes (not just the claimed type), amounts become whole minor units, the date is validated, and every AI problem falls back to
// "enter it by hand" (fallback:'manual'). The image is sent to the model and never stored by the function.
const door = require('../ai/door');
const MAGIC = { 'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47]), 'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]) };
const imageOk = (img) => { try { const b = Buffer.from(img.data.slice(0, 16), 'base64'); if (img.mediaType === 'image/webp') return b.slice(0, 4).toString() === 'RIFF'; return !!MAGIC[img.mediaType] && b.slice(0, MAGIC[img.mediaType].length).equals(MAGIC[img.mediaType]); } catch { return false; } };
const { minor } = require('./base');     // whole minor units (cents), never floats for money
async function read(ctx, req) {
  const img = req.data && req.data.image; if (!img || typeof img.data !== 'string' || !imageOk(img)) return require('../lib/errors').fail('input.invalid');
  const r = await door.run(ctx, { ...req, data: { task: 'receipt.read', input: { image: img }, requestId: req.data.requestId } });
  if (r.source !== 'ai') return { source: 'manual', reason: r.reason, resetAt: r.resetAt, fallback: 'manual' };
  const p = r.proposal; if (!p.isReceipt) return { source: 'manual', reason: 'receipt.notAReceipt', fallback: 'manual' };
  const date = /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') && !Number.isNaN(Date.parse(p.date)) ? p.date : null; const lines = (p.lines || []).map((l) => ({ name: l.name, qty: l.qty || 1, priceMinor: minor(l.price) }));
  const sum = lines.reduce((a, l) => a + l.priceMinor, 0); const total = p.total !== undefined ? minor(p.total) : sum;
  return { source: 'ai', merchant: p.merchant || null, date, currency: /^[A-Z]{3}$/.test(p.currency || '') ? p.currency : null, totalMinor: total, lines, linesSumMinor: sum, totalMatches: Math.abs(total - sum) <= Math.max(5, lines.length), usage: r.usage };
}
module.exports = { read, imageOk };
