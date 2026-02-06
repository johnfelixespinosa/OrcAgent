#!/bin/bash
# OrcAgent approval request script
# Called by PreToolUse hook when worker needs permission
# Sends request to main agent and waits for response

# Read hook input from stdin
INPUT=$(cat)

# Extract tool info
TOOL=$(echo "$INPUT" | grep -o '"tool_name":"[^"]*"' | cut -d'"' -f4)
TOOL_INPUT=$(echo "$INPUT" | grep -o '"tool_input":{[^}]*}' | head -1)

# Get this agent's role
MY_ROLE=$(redis-cli -h 127.0.0.1 KEYS "agent:*" 2>/dev/null | grep -v "agent:states" | while read key; do
  SESSION=$(redis-cli -h 127.0.0.1 HGET "$key" sessionId 2>/dev/null)
  if [ "$SESSION" = "$ITERM_SESSION_ID" ]; then
    echo "${key#agent:}"
    break
  fi
done)

# Skip if we're the main agent or not registered
if [ "$MY_ROLE" = "main" ] || [ -z "$MY_ROLE" ]; then
  echo '{"decision": "ask"}'
  exit 0
fi

# Check if main agent exists
MAIN_SESSION=$(redis-cli -h 127.0.0.1 HGET "agent:main" sessionId 2>/dev/null)
if [ -z "$MAIN_SESSION" ]; then
  echo '{"decision": "ask"}'
  exit 0
fi

# Create approval request
REQUEST_ID=$(uuidgen | tr '[:upper:]' '[:lower:]')
REQUEST_FILE="/tmp/orc-agent/approvals/${REQUEST_ID}.json"
mkdir -p /tmp/orc-agent/approvals

cat > "$REQUEST_FILE" << EOF
{
  "id": "$REQUEST_ID",
  "from": "$MY_ROLE",
  "tool": "$TOOL",
  "input": $TOOL_INPUT,
  "status": "pending",
  "timestamp": $(date +%s)
}
EOF

# Notify main agent
MAIN_UUID=$(echo "$MAIN_SESSION" | cut -d: -f2)
MESSAGE="APPROVAL REQUEST from $MY_ROLE: $TOOL - Reply with /approve $REQUEST_ID or /deny $REQUEST_ID"

osascript -e "
tell application \"iTerm2\"
  repeat with w in windows
    repeat with t in tabs of w
      repeat with s in sessions of t
        if id of s is \"$MAIN_UUID\" then
          tell s
            write text \"\" without newline
          end tell
          delay 0.3
          tell s
            write text \"$MESSAGE\"
          end tell
          return \"sent\"
        end if
      end repeat
    end repeat
  end repeat
end tell
" 2>/dev/null

# Wait for response (poll for up to 60 seconds)
for i in {1..60}; do
  STATUS=$(cat "$REQUEST_FILE" 2>/dev/null | grep -o '"status":"[^"]*"' | cut -d'"' -f4)
  if [ "$STATUS" = "approved" ]; then
    rm -f "$REQUEST_FILE"
    echo '{"decision": "allow"}'
    exit 0
  elif [ "$STATUS" = "denied" ]; then
    rm -f "$REQUEST_FILE"
    echo '{"decision": "deny"}'
    exit 0
  fi
  sleep 1
done

# Timeout - fall back to asking user
rm -f "$REQUEST_FILE"
echo '{"decision": "ask"}'
