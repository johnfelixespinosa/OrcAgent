#!/bin/bash
# OrcAgent deregister script - runs on session end
# Receives JSON on stdin with session_id

# Read JSON from stdin
INPUT=$(cat)

# Extract session_id from JSON (simple parsing)
SESSION_ID=$(echo "$INPUT" | grep -o '"session_id":"[^"]*"' | cut -d'"' -f4)

if [ -z "$SESSION_ID" ]; then
  exit 0
fi

# Find and remove agent with this session ID
for key in $(redis-cli -h 127.0.0.1 KEYS "agent:*" 2>/dev/null | grep -v "agent:states"); do
  STORED_SESSION=$(redis-cli -h 127.0.0.1 HGET "$key" sessionId 2>/dev/null)
  if [ "$STORED_SESSION" = "$SESSION_ID" ]; then
    ROLE="${key#agent:}"
    # Remove from states and delete agent key
    redis-cli -h 127.0.0.1 HDEL agent:states "$ROLE" > /dev/null 2>&1
    redis-cli -h 127.0.0.1 DEL "$key" > /dev/null 2>&1
    exit 0
  fi
done
