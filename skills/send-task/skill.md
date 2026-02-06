---
name: send-task
description: Send a task to another OrcAgent instance
arguments:
  - name: role
    description: The target agent role (e.g., researcher, frontend, test)
    required: true
  - name: task
    description: Brief description of the task
    required: true
---

# Send Task

Send a task to the **{{role}}** agent.

## Execute

```bash
/Users/johnespinosa/.claude/orc-agent/scripts/send-task.sh "{{role}}" "{{task}}" "Sent from this agent"
```

## Confirm to User

After the command succeeds (shows TASK_SENT), display this confirmation:

```
Task dispatched to {{role}}!

| Field       | Value                  |
|-------------|------------------------|
| UUID        | [UUID from output]     |
| File        | [FILE from output]     |
| To          | {{role}}               |
| Instruction | {{task}}               |

The receiving agent will run /task-complete when finished.
```
