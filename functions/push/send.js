'use strict';
// One send entry for every kind of subscription: a doc with kind:'webpush' goes through our own VAPID sender, everything else through FCM.
const fcm = require('./fcm'); const webpush = require('./webpush');
const deliver = (ctx, sub, m) => (sub.kind === 'webpush' ? webpush.send(ctx, sub, m) : fcm.send(ctx, { token: sub.token, ...m }));
module.exports = { deliver };
