// Who can see what. Skin is the most private app: photos, reactions, notes and check-ins are NEVER shared with a partner, a buddy or a circle. What may leave:
//   partner (household): the streak and "done today", and with level 'routine' the names of the routine's steps; shared products; medicated products hidden by default.
//   buddy (one mutual friend): streak and "done today", nothing else.
//   clinician link: a read-only page of the routine, the product list, the trend and the photos the person picks; expires in 7 days; no account needed.
// Every view is built from an allow-list, so a field nobody thought of cannot leak.
// the crypto loads when a share is made or read, not with the app
const V = () => import('./vault.js');
const b64 = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s); };

export const PRIVATE_KINDS = Object.freeze(['skinPhotos', 'skinCheckins', 'skinTracking', 'skinReviews', 'skinVault']);
export const isPrivateKind = (kind) => PRIVATE_KINDS.includes(kind);
export const LEVELS = ['none', 'streak', 'routine'];
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o && o[k] !== undefined).map((k) => [k, o[k]]));

export function partnerView(level, { streak, doneToday, sections = [], products = [] }) {
  if (!LEVELS.includes(level) || level === 'none') return null;
  const out = { streak: Number(streak) || 0, doneToday: !!doneToday };
  if (level === 'routine') {
    out.routine = sections.map((s) => ({ name: String(s.name), steps: s.steps.filter((x) => x.due !== false && !x.medicated).map((x) => String(x.name)) }));
    out.sharedProducts = products.filter((p) => p.shared && !p.medicated && !p.prescription).map((p) => pick(p, ['name', 'remainingPct']));
  }
  return out;
}
export const buddyView = ({ streak, doneToday }) => ({ streak: Number(streak) || 0, doneToday: !!doneToday });

// The clinician bundle: plain JSON, then sealed with a one-time key that only goes in the link's # part. `photos` = [{date, angle, bytes}] the person picked, one by one.
export function bundleOf({ routine, products, trend, photos = [], includeMedicated = false, generatedOn }) {
  return {
    v: 1, generatedOn, note: 'Shared by the person. Not medical advice from the app.',
    routine: (routine || []).map((s) => ({ name: s.name, steps: s.steps.map((x) => pick(x, ['name', 'amount', 'freqLabel'])) })),
    products: (products || []).filter((p) => includeMedicated || (!p.medicated && !p.prescription)).map((p) => pick(p, ['name', 'opened', 'startDate'])),
    trend: (trend || []).map((t) => pick(t, ['week', 'spots', 'feel'])),
    photos: photos.map((p) => ({ date: p.date, angle: p.angle, mime: p.mime || 'image/jpeg', data: b64(p.bytes) })),
  };
}
export async function sealBundle(bundle) {
  const { shareKey, sealBytes } = await V(), k = await shareKey(), s = await sealBytes(k.key, new TextEncoder().encode(JSON.stringify(bundle)), 'clinician'); return { ciphertext: b64(s.data), iv: s.iv, key: k.raw };
}
// the viewer page runs this in the browser with the key from the link's # part
export async function openBundle({ ciphertext, iv }, keyB64) {
  const { importShareKey, openBytes, unb64 } = await V(), key = await importShareKey(keyB64), b = await openBytes(key, { iv, data: unb64(ciphertext) }, 'clinician'); return b ? JSON.parse(new TextDecoder().decode(b)) : null;
}
// make a link: seal, upload, return the address (key in the # part, never sent to the server). Revoke is one call; opens shows when the page was opened.
export async function createClinicianLink({ services, bundle, base = 'https://example.invalid/skin/share' }) {
  const sealed = await sealBundle(bundle), r = await services.shareCreate({ ciphertext: sealed.ciphertext, iv: sealed.iv });
  if (!r.ok) return r;
  return { ok: true, id: r.id, expiresAt: r.expiresAt, url: (r.url || base + '/' + r.id) + '#k=' + sealed.key, revoke: () => services.shareRevoke(r.id), opens: () => services.shareOpens(r.id) };
}
