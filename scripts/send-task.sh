#!/bin/bash
# OrcAgent send-task script
# Usage: send-task.sh <role> <task> <context>

ROLE="$1"
TASK="$2"
CONTEXT="$3"

if [ -z "$ROLE" ] || [ -z "$TASK" ]; then
  echo "ERROR: Role and task required"
  echo "Usage: send-task.sh <role> <task> [context]"
  exit 1
fi

# Generate UUID and create task file
TASK_UUID=$(uuidgen | tr '[:upper:]' '[:lower:]')
TASK_FILE="/tmp/orc-agent/${TASK_UUID}.md"
mkdir -p /tmp/orc-agent

# Create task file
cat > "$TASK_FILE" << TASKEOF
# Task: $TASK
From: sender
Timestamp: $(date -u +%Y-%m-%dT%H:%M:%SZ)

## Context
$CONTEXT

## Task Details
$TASK
TASKEOF

# Push to Redis queue
TASK_JSON="{\"uuid\":\"${TASK_UUID}\",\"file\":\"${TASK_FILE}\",\"instruction\":\"${TASK}\",\"timestamp\":$(date +%s)}"
redis-cli -h 127.0.0.1 RPUSH "queue:${ROLE}" "$TASK_JSON" > /dev/null

# Get receiver's session ID and deliver
RECEIVER_SESSION_RAW=$(redis-cli -h 127.0.0.1 HGET "agent:${ROLE}" sessionId)
RECEIVER_UUID=$(echo "$RECEIVER_SESSION_RAW" | cut -d: -f2)

if [ -z "$RECEIVER_UUID" ]; then
  echo "ERROR: Agent '$ROLE' not registered"
  exit 1
fi

# Deliver via AppleScript
MESSAGE="Read and complete the task at ${TASK_FILE} then run /task-complete"
osascript -e "
tell application \"iTerm2\"
  activate
  repeat with w in windows
    repeat with t in tabs of w
      repeat with s in sessions of t
        if id of s is \"${RECEIVER_UUID}\" then
          tell s
            select
            write text \"${MESSAGE}\" without newline
          end tell
          delay 0.5
          tell s
            write text \"\"
          end tell
          return \"sent\"
        end if
      end repeat
    end repeat
  end repeat
  return \"not found\"
end tell
"

# Pop from queue and mark busy
redis-cli -h 127.0.0.1 LPOP "queue:${ROLE}" > /dev/null
redis-cli -h 127.0.0.1 HSET agent:states "${ROLE}" "busy" > /dev/null

# Output for Claude
echo "TASK_SENT"
echo "UUID=$TASK_UUID"
echo "FILE=$TASK_FILE"
echo "TO=$ROLE"
echo "INSTRUCTION=$TASK"
