---
name: task-complete
description: Signal that the current task is complete and the agent is ready for new work
arguments:
  - name: summary
    description: Optional brief summary of what was accomplished
    required: false
---

# Task Complete

You are signaling that you have completed the current task and are ready to receive new work.

## What This Does

1. Sets your agent state from BUSY to IDLE in Redis
2. Optionally logs a completion summary
3. Allows the orchestration layer to assign your next task

## Steps

### 1. Determine Your Role

First, check which role you are registered as:

```bash
# Find your registration by session ID
redis-cli -h 127.0.0.1 KEYS "agent:*" | while read key; do
  SESSION=$(redis-cli -h 127.0.0.1 HGET "$key" sessionId)
  if [ "$SESSION" = "$ITERM_SESSION_ID" ]; then
    echo "Your role: ${key#agent:}"
  fi
done
```

Or if you know your role, use it directly.

### 2. Set State to IDLE

```bash
# Replace ROLE with your actual role
redis-cli -h 127.0.0.1 HSET agent:states "ROLE" "idle"
```

### 3. Confirm Completion

After setting the state, inform the user:

```
Task complete!

State: IDLE (ready for new tasks)
{{#if summary}}
Summary: {{summary}}
{{/if}}

Waiting for next task...
```

## Quick One-Liner

If you know your role (e.g., "frontend"):

```bash
redis-cli -h 127.0.0.1 HSET agent:states "frontend" "idle" && echo "State set to IDLE"
```

## Notes

- Always run this skill when you finish a task received from another agent
- The agent wrapper monitors your state to know when to send the next task
- If you don't run /task-complete, you won't receive new tasks
- You can optionally provide a summary of what you accomplished
