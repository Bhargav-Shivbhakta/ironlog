// The browser loads its date and zone data on the first Intl call: 50 to 80 ms on a slowed phone, one call that cannot be split. Made here, off the
// page's thread, it is loaded for the page too. Started by look-boot.js; door.js waits for the answer before its first Intl call.
Intl.DateTimeFormat().resolvedOptions();
new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(0);
postMessage(1);
