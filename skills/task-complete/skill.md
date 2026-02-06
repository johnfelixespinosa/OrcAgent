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

```bash
/Users/johnespinosa/.claude/orc-agent/scripts/task-complete.sh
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
