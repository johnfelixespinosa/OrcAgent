---
name: send-task
description: Send a task to another OrcAgent instance
arguments:
  - name: role
    description: The target agent role (e.g., frontend, test)
    required: true
  - name: task
    description: Brief description of the task
    required: true
---

# Send Task to Another Agent

You are sending a task to another Claude Code agent via the OrcAgent system.

## Process

### 1. Gather Context

Before sending, you need to prepare context for the receiving agent. Ask yourself:

**Session Summary**: What have you been working on? Write a 2-3 sentence summary.

**Relevant Code**: What code snippets are most relevant to this task? Include file paths and content.

**Related Files**: What files should the receiving agent know about?

### 2. Create Task Payload

Create a task file with the gathered context:

```bash
# Generate UUID for this task
TASK_UUID=$(uuidgen | tr '[:upper:]' '[:lower:]')
TASK_FILE="/tmp/orc-agent/${TASK_UUID}.md"

# Get git context
GIT_BRANCH=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "not-a-git-repo")
GIT_WORKTREE=$(git rev-parse --show-toplevel 2>/dev/null || echo "")
GIT_COMMITS=$(git log --oneline -n 5 --no-decorate 2>/dev/null || echo "")

# Create task file
cat > "$TASK_FILE" << 'TASKEOF'
# Task: {{task}}
From: [your-role]
Timestamp: $(date -u +%Y-%m-%dT%H:%M:%SZ)

## Git Context
- **Branch:** ${GIT_BRANCH}
- **Worktree:** ${GIT_WORKTREE}
- **Working Directory:** $(pwd)
- **Recent Commits:**
${GIT_COMMITS}

## Session Context
[Write a 2-3 sentence summary of what you've been working on and why you're delegating this task]

## Code Snippets

### [file path]
```[language]
[relevant code]
```

## Related Files
- [list of file paths]

## Task Details
{{task}}

TASKEOF

echo "Task file created: $TASK_FILE"
echo "UUID: $TASK_UUID"
```

### 3. Send to Queue and Deliver

Push the task to the queue AND deliver it directly to the receiving agent:

```bash
# Create JSON message
TASK_JSON=$(cat << EOF
{
  "uuid": "${TASK_UUID}",
  "from": "[your-role]",
  "file": "${TASK_FILE}",
  "instruction": "{{task}}",
  "git": {
    "branch": "${GIT_BRANCH}",
    "worktree": "${GIT_WORKTREE}",
    "cwd": "$(pwd)"
  },
  "timestamp": $(date +%s)
}
EOF
)

# Push to Redis queue
redis-cli -h 127.0.0.1 RPUSH "queue:{{role}}" "$TASK_JSON"
```

### 4. Deliver Task to Receiver

Get the receiver's session ID and inject a simple message referencing the task file:

```bash
# Get receiver's session ID (extract UUID from w0t0p0:UUID format)
RECEIVER_SESSION_RAW=$(redis-cli -h 127.0.0.1 HGET "agent:{{role}}" sessionId)
RECEIVER_UUID=$(echo "$RECEIVER_SESSION_RAW" | cut -d: -f2)

# Create a simple message (no special characters that break AppleScript)
MESSAGE="Read and complete the task at ${TASK_FILE} then run /task-complete"

# Deliver using AppleScript with proper Enter submission
osascript -e "
tell application \"iTerm2\"
  activate
  repeat with w in windows
    repeat with t in tabs of w
      repeat with s in sessions of t
        if id of s is \"${RECEIVER_UUID}\" then
          tell s
            select
            write text \"${MESSAGE}\" without newline
            delay 0.2
            write text \"\"
          end tell
          return \"sent\"
        end if
      end repeat
    end repeat
  end repeat
  return \"not found\"
end tell
"

# Pop the task from queue since we delivered it
redis-cli -h 127.0.0.1 LPOP "queue:{{role}}" > /dev/null

# Mark receiver as busy
redis-cli -h 127.0.0.1 HSET agent:states "{{role}}" "busy"
```

### 5. Confirm Delivery

After sending and delivering, confirm:

```
Task dispatched to {{role}}!

UUID: ${TASK_UUID}
File: ${TASK_FILE}
Instruction: {{task}}

The receiving agent will see:
- Your session context and summary
- Relevant code snippets
- Git branch and commit information
- The task instructions

They will run /task-complete when finished.
```

## Important Notes

- **Include enough context**: The receiving agent doesn't have your conversation history
- **Be specific**: Vague instructions lead to misaligned results
- **Include code snippets**: Don't just reference files - include the actual code
- **Git context is automatic**: Branch and recent commits are captured automatically

## Example

If you're working on a UserCard component and need tests written:

```markdown
## Session Context
I built a UserCard component that displays user avatars, names, and status badges.
It uses the existing Avatar component. I've added TypeScript types for the user prop.

## Code Snippets

### app/components/UserCard.tsx
```tsx
export function UserCard({ user }: { user: User }) {
  return (
    <div className="flex items-center gap-2">
      <Avatar src={user.avatar} />
      <span>{user.name}</span>
      <StatusBadge status={user.status} />
    </div>
  );
}
```

## Related Files
- app/components/UserCard.tsx
- app/types/user.ts
- app/components/Avatar.tsx
```
