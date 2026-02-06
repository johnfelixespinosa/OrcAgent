---
name: deny
description: Deny a pending permission request from a worker agent
arguments:
  - name: request_id
    description: The request ID to deny
    required: true
---

# Deny Request

Deny a pending permission request from a worker agent.

## Execute

```bash
/Users/johnespinosa/.claude/orc-agent/scripts/deny.sh "{{request_id}}"
```

## Confirm

After the command succeeds, tell the user the request was denied and the worker agent will skip that action.
