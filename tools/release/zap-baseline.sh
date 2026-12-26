#!/usr/bin/env bash
# Dynamic scan of the STAGING site after a deploy (release hardening 2026-12-26). Two parts:
#   1. a header check with curl (no Docker needed): every page must carry the headers firebase.json promises
#   2. the OWASP ZAP baseline scan (passive: it spiders and reads responses, it sends no attacks) on the landing page, the app and the admin site
#
#   bash tools/release/zap-baseline.sh https://staging.<domain>            -> reports in ./zap-out/ ; exit 1 on a FAIL
#   ZAP_MINUTES=3 ZAP_IMAGE=ghcr.io/zaproxy/zaproxy@sha256:<digest> bash tools/release/zap-baseline.sh <url>
#
# Needs: curl; Docker for part 2 (skipped with a note when Docker is missing). Never point it at production without --production:
# the baseline is passive, but it still makes a few hundred requests.
# Accepted findings and their reasons: tools/release/zap-rules.tsv (IGNORE / WARN / FAIL per ZAP rule id).
set -euo pipefail
URL="${1:-}"; PROD="${2:-}"
[ -n "$URL" ] || { echo "usage: zap-baseline.sh https://<staging site> [--production]"; exit 2; }
[[ "$URL" =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?/?$ ]] || { echo "give the site's https origin, e.g. https://staging.example.com"; exit 2; }
URL="${URL%/}"
if [[ "$URL" != *staging* && "$URL" != *--* && "$PROD" != "--production" ]]; then echo "this does not look like staging ($URL); add --production to scan it anyway"; exit 2; fi
HERE="$(cd "$(dirname "$0")" && pwd)"; OUT="${ZAP_OUT:-$PWD/zap-out}"; mkdir -p "$OUT"
IMAGE="${ZAP_IMAGE:-ghcr.io/zaproxy/zaproxy:stable}"; MINUTES="${ZAP_MINUTES:-2}"
fail=0

echo "== 1. headers"
check() {  # path, then header lines that must be present (case-insensitive regex)
  local p="$1"; shift; local h; h="$(curl -sS -D - -o /dev/null --max-time 20 "$URL$p" || true)"
  [ -n "$h" ] || { echo "FAIL $p: no answer"; fail=1; return; }
  for want in "$@"; do if echo "$h" | grep -qiE "$want"; then echo "PASS $p: $want"; else echo "FAIL $p: missing $want"; fail=1; fi; done
}
COMMON=('^strict-transport-security: max-age=[0-9]{8}' '^x-content-type-options: nosniff' "^content-security-policy:.*frame-ancestors 'none'" '^referrer-policy: ' '^permissions-policy: ' '^cross-origin-opener-policy: ')
check /            "${COMMON[@]}" '^x-frame-options: (SAMEORIGIN|DENY)'
check /app/        "${COMMON[@]}" '^x-frame-options: DENY' '^x-robots-tag: noindex'
check /admin/      "${COMMON[@]}" '^x-frame-options: DENY' '^x-robots-tag: noindex, nofollow'
check /app/legal/privacy.html "${COMMON[@]}" '^x-frame-options: DENY'
# no source maps, no dev files, no repo files on the site
for p in /app/config.js.map /.git/config /firebase.json /firestore.rules /functions/index.js /docs/RELEASE.md /admin/demo.js /package.json; do
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$URL$p" || echo 000)"
  if [ "$code" = 200 ]; then echo "FAIL $p is served ($code)"; fail=1; else echo "PASS $p not served ($code)"; fi
done
# the API rewrites refuse a plain GET
for p in /api/landing-waitlist /api/client-error; do code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$URL$p" || echo 000)"; [[ "$code" =~ ^(400|403|405)$ ]] && echo "PASS GET $p -> $code" || { echo "FAIL GET $p -> $code"; fail=1; }; done

echo "== 2. OWASP ZAP baseline ($IMAGE)"
if ! command -v docker >/dev/null 2>&1; then echo "SKIP: no Docker here. Run this script on a machine with Docker, or in GitHub Actions (ubuntu-latest has it)."; exit $fail; fi
cp "$HERE/zap-rules.tsv" "$OUT/rules.tsv"; chmod -R a+rwX "$OUT"          # the ZAP image runs as its own user
for t in / /app/ /admin/; do
  name="$(echo "$t" | tr -c 'a-z\n' '_' | sed 's/^_*$/root/')"
  set +e
  docker run --rm -v "$OUT:/zap/wrk:rw" "$IMAGE" zap-baseline.py -t "$URL$t" -m "$MINUTES" -c rules.tsv -r "zap-$name.html" -J "zap-$name.json" -I
  rc=$?; set -e
  # -I: warnings do not fail; a FAIL rule (rules.tsv) still makes ZAP exit 1. 2+ = the scan itself broke.
  if [ $rc -ge 2 ]; then echo "FAIL ZAP on $t could not run (exit $rc)"; fail=1; elif [ $rc -eq 1 ]; then echo "FAIL ZAP on $t: a FAIL rule fired, see $OUT/zap-$name.html"; fail=1; else echo "PASS ZAP on $t ($OUT/zap-$name.html)"; fi
done
[ $fail -eq 0 ] && echo "RESULT: PASS" || echo "RESULT: FAIL"
exit $fail
