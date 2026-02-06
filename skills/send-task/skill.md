---
name: send-task
description: Send a task to another OrcAgent instance
arguments:
  - name: role
    description: The target agent role (optional - will auto-route or prompt)
    required: false
  - name: task
    description: Brief description of the task
    required: false
---

# Send Task

Send a task to another registered agent.

## Step 1: Get Task Description

If no task was provided, ask the user what they need done.

## Step 2: Check Available Agents

```bash
redis-cli -h 127.0.0.1 HGETALL agent:states
```

This returns pairs of `role` and `state` (idle/busy).

If no agents are registered (or only "main"), tell the user: "No worker agents registered. Start another Claude session and run /register-agent first."

## Step 3: Route the Task

If a role was explicitly provided, use that role.

Otherwise, **intelligently route based on the task description:**

| Task contains... | Route to |
|------------------|----------|
| test, spec, coverage, assert, TDD | `test` |
| UI, CSS, component, frontend, styling, Tailwind, React, view | `frontend` |
| API, database, backend, model, migration, controller, endpoint | `backend` |
| research, find, explore, investigate, search, analyze codebase | `research` |
| review, audit, check code, code quality, PR review | `reviewer` |
| implement, build, feature, add functionality | `feature` |

**Routing rules:**
1. If the task clearly matches ONE registered agent → auto-route to that agent
2. If multiple agents could handle it → prompt user to choose from the matching registered agents
3. If no clear match → prompt user to choose from all registered agents

Use AskUserQuestion when prompting, showing only agents that are actually registered.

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
