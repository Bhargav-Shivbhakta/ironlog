'use strict';
// Event bodies shaped like Paddle Billing's published notification examples (https://developer.paddle.com/webhooks/overview).
// Invented ids and times; no real customers. Built, not recorded live.
const sub = (o = {}) => ({
  event_id: o.event_id || 'evt_01h0000000000000000000001', event_type: o.type || 'subscription.created', occurred_at: o.at || '2026-12-17T12:00:00.000Z', notification_id: 'ntf_1',
  data: {
    id: 'sub_01h00000000000000000001', status: o.status || 'active', customer_id: 'ctm_01h0000000000000000001',
    items: [{ status: 'active', quantity: 1, price: { id: o.price || 'pri_body', product_id: 'pro_1' } }],
    current_billing_period: { starts_at: '2026-12-17T12:00:00Z', ends_at: o.ends || '2027-01-17T12:00:00Z' }, next_billed_at: o.ends || '2027-01-17T12:00:00Z',
    scheduled_change: o.cancelAt ? { action: 'cancel', effective_at: o.cancelAt } : null, custom_data: o.noCustom ? null : { billingId: o.billingId || 'bid_sample' },
  },
});
const adjustment = (o = {}) => ({ event_id: o.event_id || 'evt_adj1', event_type: 'adjustment.updated', occurred_at: o.at || '2026-12-18T09:00:00Z', data: { id: 'adj_1', action: o.action || 'refund', type: o.type || 'full', status: o.status || 'approved', subscription_id: 'sub_01h00000000000000000001', transaction_id: 'txn_1' } });
module.exports = { sub, adjustment };
