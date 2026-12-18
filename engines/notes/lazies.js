// The heavy pieces, loaded on first use.
import { lazy, lazyFns } from './lazy.js';
export const SEC = lazy(() => import('./sections.js'));
export const K = lazyFns(() => import('./crypto.js'));
