#!/bin/sh
# Installs a git pre-push hook that runs tools/check/rules-check.js (rule Q-1: all checks pass before a push)
# and blocks force pushes and remote deletes (rule R-3).
#   sh tools/check/install-hooks.sh            install
#   sh tools/check/install-hooks.sh --force    replace a hook that is not ours (the old one is kept as pre-push.bak)
#   sh tools/check/install-hooks.sh --remove   uninstall
# Skip once, in an emergency only (log why in SIGNOFF.md): git push --no-verify
set -e
ROOT=$(git rev-parse --show-toplevel)
HOOK=$(git -C "$ROOT" rev-parse --git-path hooks)/pre-push
case "$HOOK" in /*) ;; *) HOOK="$ROOT/$HOOK" ;; esac
MARK="# home-hub rules-check hook"
if [ "$1" = "--remove" ]; then
  if [ -f "$HOOK" ] && grep -q "$MARK" "$HOOK"; then rm "$HOOK"; echo "removed $HOOK"; else echo "no rules-check hook installed"; fi
  exit 0
fi
if [ -f "$HOOK" ] && ! grep -q "$MARK" "$HOOK"; then
  if [ "$1" != "--force" ]; then echo "A different pre-push hook exists at $HOOK. Re-run with --force to replace it (it is kept as pre-push.bak)." >&2; exit 1; fi
  cp "$HOOK" "$HOOK.bak"
fi
mkdir -p "$(dirname "$HOOK")"
cat > "$HOOK" <<'HOOKEOF'
#!/bin/sh
# home-hub rules-check hook
ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT" || exit 1
command -v node >/dev/null 2>&1 || { echo "pre-push: node not found, cannot run rules-check" >&2; exit 1; }
# R-3: no force push. git sends "<local ref> <local sha> <remote ref> <remote sha>" per ref on stdin.
ZERO=0000000000000000000000000000000000000000
while read -r lref lsha rref rsha; do
  [ "$lsha" = "$ZERO" ] && { echo "pre-push: R-3, deleting a remote ref is blocked ($rref)" >&2; exit 1; }
  [ "$rsha" = "$ZERO" ] && continue
  git merge-base --is-ancestor "$rsha" "$lsha" 2>/dev/null || { echo "pre-push: R-3, this push is not a fast-forward of $rref (force push). Undo with git revert instead." >&2; exit 1; }
done
echo "pre-push: running tools/check/rules-check.js (about a minute)..."
node tools/check/rules-check.js
code=$?
if [ "$code" -ne 0 ]; then
  echo "pre-push: rules-check FAILED (exit $code). Fix the FAIL lines above, or see tools/check/README.md." >&2
  exit 1
fi
exit 0
HOOKEOF
chmod +x "$HOOK"
echo "installed $HOOK"
