#!/bin/bash
# OrcAgent denial script
# Usage: deny.sh <request_id>

REQUEST_ID="$1"
REQUEST_FILE="/tmp/orc-agent/approvals/${REQUEST_ID}.json"

if [ -z "$REQUEST_ID" ]; then
  echo "ERROR: Request ID required"
  echo "Usage: deny.sh <request_id>"
  exit 1
fi

if [ ! -f "$REQUEST_FILE" ]; then
  echo "ERROR: Request not found: $REQUEST_ID"
  exit 1
fi

# Update status to denied
sed -i '' 's/"status":"pending"/"status":"denied"/' "$REQUEST_FILE" 2>/dev/null || \
sed -i 's/"status":"pending"/"status":"denied"/' "$REQUEST_FILE"

echo "DENIED"
echo "REQUEST_ID=$REQUEST_ID"
