#!/bin/bash
# OrcAgent cleanup script - removes all registered agents
# Usage: cleanup-agents.sh [--all]

if [ "$1" = "--all" ]; then
  # Remove all agents
  for key in $(redis-cli -h 127.0.0.1 KEYS "agent:*" 2>/dev/null); do
    if [ "$key" = "agent:states" ]; then
      redis-cli -h 127.0.0.1 DEL agent:states > /dev/null
    else
      ROLE="${key#agent:}"
      redis-cli -h 127.0.0.1 HDEL agent:states "$ROLE" > /dev/null 2>&1
      redis-cli -h 127.0.0.1 DEL "$key" > /dev/null
    fi
  done
  echo "All agents removed"
else
  echo "Current agents:"
  redis-cli -h 127.0.0.1 HGETALL agent:states 2>/dev/null
  echo ""
  echo "Run with --all to remove all agents"
fi
