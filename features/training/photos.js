// Progress photos with compare. The photos themselves are the Skin vault's: encrypted on the device before they go anywhere (AES-GCM, recovery key),
// never part of any sharing level. This file only chooses which two to put side by side. Behind a storage toggle (kv `training.photos`, off by default).
import { daysBetween } from '../../engines/time/civil.js';
export const ANGLES = ['Front', 'Left side', 'Right side'];
export function createProgressPhotos({ photos, kv, today }) {
  const on = async () => !!(kv && (await kv.get('training.photos')));
  return {
    available: !!photos, on,
    setOn: (v) => (kv ? kv.set('training.photos', !!v) : null),
    async list() { return photos && (await on()) ? (await photos.list()).slice().sort((a, b) => (a.date < b.date ? 1 : -1)) : []; },
    // oldest and newest of the same angle, with the days between; or the two newest when only one angle exists
    async pair(angle) {
      const all = await this.list(), by = (a) => all.filter((p) => !a || p.angle === a);
      const pool = by(angle).length >= 2 ? by(angle) : all; if (pool.length < 2) return null;
      const a = pool[pool.length - 1], b = pool[0]; return { before: a, after: b, days: daysBetween(a.date, b.date), today: today() };
    },
    async add(o) { if (!photos) throw new Error('photos'); if (!(await on())) throw Object.assign(new Error('off'), { code: 'off' }); return photos.add(o); },
    image: (id) => photos.image(id), thumbnail: (id) => photos.thumbnail(id), remove: (id) => photos.remove(id),
  };
}
