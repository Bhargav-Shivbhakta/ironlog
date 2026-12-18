'use strict';
// Web push endpoints we will POST to: the browsers' own push services only (security review M2). Anything else (any other https host, an IP, a port,
// user:pass@, a look-alike suffix) is refused at registration and again before every send, so a subscription can never point our functions at another server.
//   Chrome, Edge (Chromium), Opera, Samsung: fcm.googleapis.com     Firefox: *.push.services.mozilla.com     Legacy Edge/Windows: *.notify.windows.com     Safari: web.push.apple.com
const HOSTS = [/^fcm\.googleapis\.com$/, /^[a-z0-9-]+\.push\.services\.mozilla\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/, /^web\.push\.apple\.com$/];
function endpointOk(e) {
  if (typeof e !== 'string' || !/^https:\/\/[^\s]{8,1000}$/.test(e)) return false;
  let u; try { u = new URL(e); } catch (_) { return false; }
  return u.protocol === 'https:' && !u.username && !u.password && u.port === '' && HOSTS.some((h) => h.test(u.hostname));
}
module.exports = { endpointOk, HOSTS };
