'use strict';
// Shapes from https://plaid.com/docs/api/link/ and /api/products/transactions/ (sandbox-style, invented ids and values).
const tx = (id, o = {}) => ({ transaction_id: id, account_id: 'acc_1', amount: o.amount ?? 12.34, iso_currency_code: o.cur === undefined ? 'USD' : o.cur, unofficial_currency_code: null, date: '2026-12-10', name: o.name || 'COFFEE SHOP 123', merchant_name: o.merchant === undefined ? 'Corner Coffee' : o.merchant, pending: !!o.pending, pending_transaction_id: o.pend || null, personal_finance_category: { primary: 'FOOD_AND_DRINK', detailed: 'FOOD_AND_DRINK_COFFEE', confidence_level: 'HIGH' } });
const page = (o) => ({ added: o.added || [], modified: o.modified || [], removed: o.removed || [], next_cursor: o.cursor, has_more: !!o.more, transactions_update_status: 'HISTORICAL_UPDATE_COMPLETE', request_id: 'req_1' });
const perr = (status, type, code, msg = 'x') => ({ status, json: { error_type: type, error_code: code, error_message: msg, display_message: null, request_id: 'req_e' } });
module.exports = { tx, page, perr };
