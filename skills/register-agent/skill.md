---
name: register-agent
description: Register this Claude Code instance as an OrcAgent with a specific role
arguments:
  - name: role
    description: Optional pre-selected role (must be one of the valid roles)
    required: false
---

# Register Agent

Register this Claude Code instance as an OrcAgent worker.

## Step 1: Select Role

If no role was provided, use AskUserQuestion to let the user choose:

```json
{
  "questions": [{
    "question": "What role should this agent have?",
    "header": "Agent Role",
    "options": [
      {"label": "main", "description": "Primary orchestrator that coordinates other agents"},
      {"label": "feature", "description": "Implements new features and functionality"},
      {"label": "frontend", "description": "UI/UX work, components, styling"},
      {"label": "backend", "description": "API, database, server-side logic"},
      {"label": "test", "description": "Writes and runs tests"},
      {"label": "research", "description": "Explores codebases, gathers information"},
      {"label": "reviewer", "description": "Reviews code for quality, bugs, and best practices"}
    ],
    "multiSelect": false
  }]
}
```

**Valid roles:** `main`, `feature`, `frontend`, `backend`, `test`, `research`, `reviewer`

If the user provided a role argument, validate it matches one of the valid roles above. If not, ask them to choose from the list.

## Step 2: Execute Registration

Once you have a valid role, run:

```bash
/Users/johnespinosa/.claude/orc-agent/scripts/register.sh "<selected_role>"
```

## Step 3: Confirm to User

After the command succeeds (shows REGISTRATION_SUCCESS), display this confirmation:

```
Agent registered successfully!

| Field     | Value                    |
|-----------|--------------------------|
| Role      | <selected_role>          |
| Session   | [SESSION from output]    |
| Directory | [CWD from output]        |
| State     | IDLE                     |

This agent is now ready to receive tasks via /send-task from other agents.
When you receive a task, complete it and run /task-complete to signal completion.
```

## Notes

- If Redis is not running: `cd ~/.claude/orc-agent && docker-compose up -d`
