// The one module every door page loads: `<html data-door="…">` says which door this page is.
import { boot } from './door.js';
boot(document.documentElement.dataset.door || 'today').catch((e) => { document.body.insertAdjacentHTML('afterbegin', `<p role="alert" style="padding:16px">Could not start: ${String(e.message).replace(/</g, '&lt;')}</p>`); throw e; });
