// The one module every door page loads: `<html data-door="…">` says which door this page is.
import { boot } from './door.js';
boot(document.documentElement.dataset.door || 'today').catch((e) => { const p = document.createElement('p'); p.setAttribute('role', 'alert'); p.style.padding = '16px'; p.textContent = 'Could not start: ' + e.message; document.body.prepend(p); throw e; });
