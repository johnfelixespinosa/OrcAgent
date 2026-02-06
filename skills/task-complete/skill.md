---
name: task-complete
description: Signal that the current task is complete and the agent is ready for new work
arguments:
  - name: summary
    description: Optional brief summary of what was accomplished
    required: false
---

# Task Complete

Signal that you have completed your current task and are ready for new work.

## Execute Completion

Run this single command to find your role and set state to IDLE:

```bash
# Find role by session ID and set to idle
ROLE=$(redis-cli -h 127.0.0.1 KEYS "agent:*" | grep -v "agent:states" | while read key; do
  SESSION=$(redis-cli -h 127.0.0.1 HGET "$key" sessionId)
  if [ "$SESSION" = "$ITERM_SESSION_ID" ]; then
    echo "${key#agent:}"
    break
  fi
done) && \
redis-cli -h 127.0.0.1 HSET agent:states "$ROLE" "idle" > /dev/null && \
echo "TASK_COMPLETE" && \
echo "ROLE=$ROLE" && \
echo "STATE=idle"
```

## Confirm to User

After the command succeeds, display this confirmation:

```
Task complete!

| Field  | Value                |
|--------|----------------------|
| Role   | [ROLE from output]   |
| State  | IDLE                 |
{{#if summary}}
| Summary| {{summary}}          |
{{/if}}

Ready for next task.
```
