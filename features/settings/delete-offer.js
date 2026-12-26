// Delete account (docs/ACCOUNTS.md §7): before the final "Delete account?" question, offer the person their data first. "Download my data"
// starts the export (Settings → Privacy and data → Export) and stops the deletion, so they can come back once the file is ready;
// "Continue to delete" (and Escape) goes on to the final question, which still asks.
//   offerExport({ask, exportData}) -> Promise<boolean>  true: go on to the final question; false: the export was started instead
import { t } from '../../core/i18n/i18n.js';
import { BRAND } from '../../core/brand.js';

export const OFFER = {
  title: () => t('settings.delete_offer_title', 'Download your data first?'),
  body: () => t('settings.delete_offer_body', 'Your file has everything you keep in {name}. It is ready in a few minutes. Your export is kept for 7 days; the download link is made fresh each time.', { name: BRAND.name }),
  download: () => t('settings.delete_offer_download', 'Download my data'),
  go: () => t('settings.delete_offer_continue', 'Continue to delete'),
};
export async function offerExport({ ask, exportData }) {
  const download = await ask({ title: OFFER.title(), body: OFFER.body(), confirm: OFFER.download(), cancel: OFFER.go() });
  if (!download) return true;
  await exportData();
  return false;
}
