#!/bin/bash
# OrcAgent task-complete script
# Usage: task-complete.sh

# Find the role for this session
ROLE=$(redis-cli -h 127.0.0.1 KEYS "agent:*" | grep -v "agent:states" | while read key; do
  SESSION=$(redis-cli -h 127.0.0.1 HGET "$key" sessionId)
  if [ "$SESSION" = "$ITERM_SESSION_ID" ]; then
    echo "${key#agent:}"
    break
  fi
done)

if [ -z "$ROLE" ]; then
  echo "ERROR: Could not determine agent role. Is this agent registered?"
  exit 1
fi

# Set state to idle
redis-cli -h 127.0.0.1 HSET agent:states "$ROLE" "idle" > /dev/null

# Output for Claude
echo "TASK_COMPLETE"
echo "ROLE=$ROLE"
echo "STATE=idle"
