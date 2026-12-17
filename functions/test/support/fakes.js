'use strict';
// Obviously fake credentials, assembled at run time so secret scanners (K-2) do not mistake test data for a real key.
const P = ['sk', 'ant', 'api03'].join('-');
module.exports = { FAKE_KEY: `${P}-PLATFORMKEY-0123456789abcdef`, FAKE_OWN_KEY: `${P}-OWNERKEY-0123456789abcdefgh`, fakeKey: (tag) => `${P}-${tag}-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa` };
