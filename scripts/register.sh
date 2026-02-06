#!/bin/bash
# OrcAgent registration script
# Usage: register.sh <role>

ROLE="$1"
if [ -z "$ROLE" ]; then
  echo "ERROR: Role required"
  exit 1
fi

# Register with Redis
redis-cli -h 127.0.0.1 HSET agent:states "$ROLE" "idle" > /dev/null
redis-cli -h 127.0.0.1 HSET "agent:$ROLE" \
  sessionId "$ITERM_SESSION_ID" \
  cwd "$(pwd)" \
  registeredAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)" > /dev/null

# Output for Claude to parse
echo "REGISTRATION_SUCCESS"
echo "ROLE=$ROLE"
echo "SESSION=$ITERM_SESSION_ID"
echo "CWD=$(pwd)"
echo "STATE=idle"
