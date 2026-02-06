---
name: register-agent
description: Register this Claude Code instance as an OrcAgent with a specific role
arguments:
  - name: role
    description: The role identifier for this agent (e.g., feature, frontend, test)
    required: true
---

# Register Agent

You are registering this Claude Code instance as an OrcAgent worker.

## What This Does

1. Captures the current iTerm2 session ID
2. Registers this agent with the specified role in Redis
3. Sets the agent state to IDLE (ready to receive tasks)

## Steps

### 1. Get Session Information

Execute this command to get the iTerm2 session ID:

```bash
echo "Session ID: $ITERM_SESSION_ID"
echo "Current directory: $(pwd)"
```

### 2. Register with Redis

Execute the following to register this agent:

```bash
# Set agent state to idle
redis-cli -h 127.0.0.1 HSET agent:states "{{role}}" "idle"

# Set agent metadata
redis-cli -h 127.0.0.1 HSET "agent:{{role}}" \
  sessionId "$ITERM_SESSION_ID" \
  cwd "$(pwd)" \
  registeredAt "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
```

### 3. Verify Registration

```bash
# Verify state
redis-cli -h 127.0.0.1 HGET agent:states "{{role}}"

# Verify metadata
redis-cli -h 127.0.0.1 HGETALL "agent:{{role}}"
```

### 4. Confirm to User

After successful registration, inform the user:

```
Agent registered successfully!

Role: {{role}}
Session: [session ID from step 1]
Directory: [current directory]
State: IDLE

This agent is now ready to receive tasks via /send-task from other agents.
When you receive a task, complete it and run /task-complete to signal completion.
```

## Notes

- Each agent role should be unique across all Claude Code instances
- Common roles: `feature`, `frontend`, `backend`, `test`, `docs`, `review`
- The agent wrapper process will use this registration to deliver tasks
- If Redis is not running, start it with: `cd ~/.claude/orc-agent && docker-compose up -d`
