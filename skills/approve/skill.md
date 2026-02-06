---
name: approve
description: Approve a pending permission request from a worker agent
arguments:
  - name: request_id
    description: The request ID to approve
    required: true
---

# Approve Request

Approve a pending permission request from a worker agent.

## Execute

```bash
/Users/johnespinosa/.claude/orc-agent/scripts/approve.sh "{{request_id}}"
```

## Confirm

After the command succeeds, tell the user the request was approved and the worker agent will continue.
