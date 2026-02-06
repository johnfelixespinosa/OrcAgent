---
name: register-agent
description: Register this Claude Code instance as an OrcAgent with a specific role
arguments:
  - name: role
    description: The role identifier for this agent (e.g., feature, frontend, test)
    required: true
---

# Register Agent

Register this Claude Code instance as an OrcAgent worker with role **{{role}}**.

## Execute Registration

```bash
/Users/johnespinosa/.claude/orc-agent/scripts/register.sh "{{role}}"
```

## Confirm to User

After the command succeeds (shows REGISTRATION_SUCCESS), display this confirmation using a markdown table:

```
Agent registered successfully!

| Field     | Value                    |
|-----------|--------------------------|
| Role      | {{role}}                 |
| Session   | [SESSION from output]    |
| Directory | [CWD from output]        |
| State     | IDLE                     |

This agent is now ready to receive tasks via /send-task from other agents.
When you receive a task, complete it and run /task-complete to signal completion.
```

## Notes

- Common roles: `main`, `researcher`, `frontend`, `backend`, `test`, `reviewer`
- If Redis is not running: `cd ~/.claude/orc-agent && docker-compose up -d`
