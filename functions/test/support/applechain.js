'use strict';
// Builds a throw-away Apple-shaped certificate chain with the openssl CLI (root -> WWDR-style intermediate -> leaf) and signs JWS
// with the leaf key, so the real verification code runs against real X.509 certificates and real ES256 signatures.
// Keys live only in a temp dir and are never written into the repo.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs'); const os = require('node:os'); const path = require('node:path'); const crypto = require('node:crypto');
function hasOpenssl() { try { execFileSync('openssl', ['version'], { stdio: 'pipe' }); return true; } catch { return false; } }
function make({ omitLeafOid = false, omitInterOid = false } = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'chain-')); const w = (n, s) => fs.writeFileSync(path.join(d, n), s);
  const sh = (args) => execFileSync('openssl', args, { cwd: d, stdio: 'pipe' });
  w('root.cnf', '[req]\ndistinguished_name=dn\nx509_extensions=v3\nprompt=no\n[dn]\nCN=Test Root G3\n[v3]\nbasicConstraints=critical,CA:true\nkeyUsage=critical,keyCertSign,cRLSign\n');
  w('inter.ext', `basicConstraints=critical,CA:true\nkeyUsage=critical,keyCertSign,cRLSign\n${omitInterOid ? '' : '1.2.840.113635.100.6.2.1=ASN1:NULL\n'}`);
  w('leaf.ext', `basicConstraints=critical,CA:false\nkeyUsage=critical,digitalSignature\n${omitLeafOid ? '' : '1.2.840.113635.100.6.11.1=ASN1:NULL\n'}`);
  for (const n of ['root', 'inter', 'leaf']) sh(['ecparam', '-name', 'prime256v1', '-genkey', '-noout', '-out', `${n}.key`]);
  sh(['req', '-new', '-x509', '-key', 'root.key', '-days', '3650', '-out', 'root.pem', '-config', 'root.cnf']);
  for (const [n, issuer] of [['inter', 'root'], ['leaf', 'inter']]) {
    sh(['req', '-new', '-key', `${n}.key`, '-subj', `/CN=Test ${n}`, '-out', `${n}.csr`]);
    sh(['x509', '-req', '-in', `${n}.csr`, '-CA', `${issuer}.pem`, '-CAkey', `${issuer}.key`, '-CAcreateserial', '-days', '3650', '-extfile', `${n}.ext`, '-out', `${n}.pem`]);
  }
  const cert = (n) => new crypto.X509Certificate(fs.readFileSync(path.join(d, `${n}.pem`)));
  const x5c = ['leaf', 'inter', 'root'].map((n) => cert(n).raw.toString('base64'));
  const leafKey = fs.readFileSync(path.join(d, 'leaf.key'), 'utf8');
  const sign = (payload, { alg = 'ES256', chain = x5c, key = leafKey } = {}) => {
    const h = Buffer.from(JSON.stringify({ alg, x5c: chain })).toString('base64url'); const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${h}.${p}.${crypto.sign('sha256', Buffer.from(`${h}.${p}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
  };
  return { x5c, rootFp: cert('root').fingerprint256, sign, leafKey, dir: d };
}
module.exports = { make, hasOpenssl };
