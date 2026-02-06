---
name: send-task
description: Send a task to another OrcAgent instance
arguments:
  - name: role
    description: The target agent role
    required: false
  - name: task
    description: Brief description of the task
    required: false
---

# Send Task

Send a task to another registered agent.

## Step 1: Check Available Agents

First, check which agents are currently registered:

```bash
redis-cli -h 127.0.0.1 HGETALL agent:states
```

This returns pairs of `role` and `state` (idle/busy). Only show agents that are registered.

If no agents are registered, tell the user: "No agents are currently registered. Start another Claude session and run /register-agent first."

## Step 2: Select Target Agent

If no role was provided, use AskUserQuestion with the registered agents as options.

**Valid roles:** `main`, `feature`, `frontend`, `backend`, `test`, `research`, `reviewer`

Only show roles that are currently registered in Redis.

## Step 3: Get Task Description

If no task was provided, use AskUserQuestion to ask what task to send.

## Step 4: Execute

Once you have both role and task:

```bash
/Users/johnespinosa/.claude/orc-agent/scripts/send-task.sh "<role>" "<task>" "Sent from this agent"
```

## Step 5: Confirm to User

After the command succeeds (shows TASK_SENT), display:

```
Task dispatched to <role>!

| Field       | Value                  |
|-------------|------------------------|
| UUID        | [UUID from output]     |
| File        | [FILE from output]     |
| To          | <role>                 |
| Instruction | <task>                 |

The receiving agent will run /task-complete when finished.
```
