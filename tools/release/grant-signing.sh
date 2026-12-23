#!/usr/bin/env bash
# Lets the functions' runtime service account sign download links (data export, storageGet) by signing as itself through IAM
# (iam.serviceAccounts.signBlob). Without it production refuses every signed link: functions/lib/signing.js answers storage.signingRefused.
# Launch audit B6; docs/RELEASE-BROWSER.md §4 and docs/RELEASE.md H. Run once per project, by someone who may change IAM (the CEO):
#   bash tools/release/grant-signing.sh <project id> [runtime service account email]
# The default account is the one 2nd-gen functions run as: <project number>-compute@developer.gserviceaccount.com.
# Check afterwards: ACCESS_TOKEN=$(gcloud auth print-access-token) node tools/release/sa-preflight.js --project <id> --signing
set -euo pipefail
PROJECT="${1:?usage: grant-signing.sh <project id> [service account email]}"
SA="${2:-}"
if [ -z "$SA" ]; then
  NUMBER=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
  SA="${NUMBER}-compute@developer.gserviceaccount.com"
fi
echo "Granting roles/iam.serviceAccountTokenCreator to $SA on itself (project $PROJECT)"
gcloud iam service-accounts add-iam-policy-binding "$SA" \
  --project="$PROJECT" \
  --member="serviceAccount:$SA" \
  --role=roles/iam.serviceAccountTokenCreator \
  --condition=None
echo "Done. IAM changes can take a few minutes to apply."
