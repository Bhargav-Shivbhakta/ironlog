// Today's own tools in the top bar (edit mode: undo, redo, add, pages; at rest: Edit, banner options, the side panel).
// Loaded with Today's screen only (another door's first paint does not carry it: the shell budget); features/chrome.js puts it in the bar.
import { icon as ic } from '../core/ui/icon.js';
import { isWide } from '../core/ui/viewport.js';

export function toolbarHTML({ edit, paged, big, panelOn, canUndo, canRedo }) {
  const layouts = !paged && isWide() ? `<button type="button" class="btn btn--secondary btn--s" data-act="lay.presets">${ic('layout-grid', 'icon--s')}Layouts</button>` : '';
  if (edit) return `<div class="toolbar glass glass-float"><button type="button" class="icon-btn" data-act="lay.undo" aria-label="Undo layout change"${canUndo ? '' : ' disabled'}>${ic('undo-2')}</button><button type="button" class="icon-btn" data-act="lay.redo" aria-label="Redo layout change"${canRedo ? '' : ' disabled'}>${ic('redo-2')}</button><button type="button" class="icon-btn" data-act="lay.add" aria-label="Add a widget">${ic('plus')}</button>${paged ? `<button type="button" class="icon-btn" data-act="lay.addpage" aria-label="Add a page">${ic('copy-plus')}</button><button type="button" class="icon-btn" data-act="lay.presets" aria-label="Layouts">${ic('layout-grid')}</button>` : ''}</div>${layouts}<button type="button" class="btn btn--primary btn--s" data-act="lay.done">Done</button>`;
  return `<div class="toolbar glass glass-float"><button type="button" class="icon-btn" data-act="lay.edit" aria-label="Edit Today">${ic('pencil')}</button><button type="button" class="icon-btn" data-act="banner.menu" aria-label="Banner options">${ic('ellipsis')}</button>${big ? `<button type="button" class="icon-btn panel-toggle2" data-act="panel.toggle" aria-pressed="${panelOn}" aria-label="${panelOn ? 'Hide' : 'Show'} side panel">${ic('panel-right')}</button>` : ''}</div>`;
}
