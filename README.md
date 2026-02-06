# OrcAgent

Multi-instance Claude Code orchestration system. Coordinate multiple Claude Code agents running in separate iTerm2 terminals via Redis queues.

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ iTerm2 Window   │    │ iTerm2 Window   │    │ iTerm2 Window   │
│ Claude Code     │    │ Claude Code     │    │ Claude Code     │
│ role: "main"    │    │ role: "research"│    │ role: "test"    │
└────────┬────────┘    └────────┬────────┘    └────────┬────────┘
         │                      │                      │
         └──────────────────────┼──────────────────────┘
                                │
                    AppleScript injection
                                │
                                ▼
         ┌─────────────────────────────────────────────┐
         │              Redis (Docker)                  │
         │  • Agent Registry (HASH agent:states)       │
         │  • Session Metadata (HASH agent:<role>)     │
         │  • Task Queues (LIST queue:<role>)          │
         │  • Bound to 127.0.0.1 only                  │
         └─────────────────────────────────────────────┘
                                │
                                ▼
         ┌─────────────────────────────────────────────┐
         │           /tmp/orc-agent/                   │
         │  • Task payloads stored as markdown files   │
         │  • Human-debuggable, cat-able               │
         └─────────────────────────────────────────────┘
```

## Quick Start

### 1. Start Redis

```bash
cd ~/.claude/orc-agent
docker-compose up -d
```

### 2. Configure Global Permissions

Add these to `~/.claude/settings.json` (NOT settings.local.json) for prompt-free operation across ALL projects:

```json
{
  "permissions": {
    "allow": [
      "Bash(/Users/YOUR_USERNAME/.claude/orc-agent/scripts/register.sh *)",
      "Bash(/Users/YOUR_USERNAME/.claude/orc-agent/scripts/send-task.sh *)",
      "Bash(/Users/YOUR_USERNAME/.claude/orc-agent/scripts/task-complete.sh)",
      "Bash(/Users/YOUR_USERNAME/.claude/orc-agent/scripts/task-complete.sh *)",
      "Bash(redis-cli *)",
      "Bash(osascript *)",
      "Read(//tmp/orc-agent/**)",
      "Write(//tmp/orc-agent/**)",
      "Read(//private/tmp/orc-agent/**)",
      "Write(//private/tmp/orc-agent/**)",
      "Edit(//tmp/orc-agent/**)",
      "Edit(//private/tmp/orc-agent/**)"
    ]
  }
}
```

**Important:**
- Use `~/.claude/settings.json` (global), not `settings.local.json` (project-scoped)
- Replace `YOUR_USERNAME` with your actual username (e.g., `/Users/john/...`)
- Use space before `*` for arguments (not `:*` which is deprecated)

### 3. Symlink Skills

```bash
ln -s ~/.claude/orc-agent/skills/* ~/.claude/skills/
```

### 4. Usage

1. **Open iTerm2 windows** (not tabs) for each agent

2. **Start Claude Code** in each window and register:
   ```
   /register-agent main
   /register-agent research
   /register-agent test
   ```

3. **Send tasks between agents**:
   ```
   /send-task research "Find all API endpoints in the codebase"
   ```

4. **Agents complete tasks** and signal when done:
   ```
   /task-complete
   ```

## Skills

### `/register-agent <role>`
Register the current Claude Code session as an agent with a specific role. Stores the iTerm2 session ID for message delivery.

**Example roles:** `main`, `research`, `frontend`, `backend`, `test`, `reviewer`

### `/send-task <role> "<task>"`
Send a task to another registered agent. The task is:
1. Written to `/tmp/orc-agent/<uuid>.md`
2. Queued in Redis
3. Delivered to the target agent's iTerm2 session via AppleScript
4. Automatically submitted (Enter key sent)

### `/task-complete`
Signal that you've finished the current task. Sets your agent state back to IDLE.

## How It Works

1. **Registration** stores the agent's iTerm2 session ID and working directory in Redis
2. **Send task** writes a task file and uses AppleScript to inject the message into the target agent's terminal
3. **The receiving agent** reads the task file and works autonomously
4. **Task complete** updates Redis state so the orchestrating agent knows work is done

## Debugging

```bash
# Check registered agents
redis-cli -h 127.0.0.1 HGETALL agent:states

# Check agent metadata
redis-cli -h 127.0.0.1 HGETALL agent:research

# View pending tasks
ls /tmp/orc-agent/

# View a task file
cat /tmp/orc-agent/<uuid>.md
```

## Task File Format

Tasks are stored as markdown files in `/tmp/orc-agent/<uuid>.md`:

```markdown
# Task: Write tests for UserCard
From: sender
Timestamp: 2024-02-05T12:00:00Z

## Context
Sent from this agent

## Task Details
Write tests for UserCard
```

## Configuration

### Redis
Redis runs in Docker, bound to `127.0.0.1:6379` only (not network accessible).

```bash
cd ~/.claude/orc-agent
docker-compose up -d   # Start
docker-compose down    # Stop
redis-cli -h 127.0.0.1 ping  # Test connection
```

## Troubleshooting

**Redis not connecting:**
```bash
cd ~/.claude/orc-agent
docker-compose up -d
redis-cli -h 127.0.0.1 ping  # Should return PONG
```

**Agent not receiving tasks:**
1. Check registration: `redis-cli -h 127.0.0.1 HGETALL agent:states`
2. Verify the target agent's session ID is valid
3. Make sure the receiving agent's iTerm2 window is open

**Permission prompts appearing:**
- Ensure `~/.claude/settings.local.json` has the correct permissions (see Setup above)
- Use absolute paths, not `~` - e.g., `/Users/john/.claude/orc-agent/scripts/`
- Restart Claude Code sessions after changing permissions

**AppleScript not injecting messages:**
- Make sure you're using iTerm2 (not Terminal.app or other terminals)
- Grant iTerm2 accessibility permissions in System Preferences
- Use separate iTerm2 windows, not tabs (for clearer session targeting)

**Task file not found:**
```bash
mkdir -p /tmp/orc-agent
ls /tmp/orc-agent/
```

## Security

- Redis is bound to `127.0.0.1` only - not accessible from network
- Task files are stored locally in `/tmp/orc-agent/`
- No data leaves your machine
- AppleScript only targets local iTerm2 sessions

## Requirements

- macOS (for iTerm2 + AppleScript)
- iTerm2
- Docker (for Redis)
- Claude Code CLI

## License

MIT
