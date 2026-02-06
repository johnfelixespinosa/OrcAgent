# OrcAgent

Multi-instance Claude Code orchestration system. Coordinate multiple Claude Code agents running in separate iTerm2 terminals via Redis queues.

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ iTerm2 Tab      │    │ iTerm2 Tab      │    │ iTerm2 Tab      │
│ Claude Code     │    │ Claude Code     │    │ Claude Code     │
│ role: "feature" │    │ role: "frontend"│    │ role: "test"    │
└────────┬────────┘    └────────┬────────┘    └────────┬────────┘
         │                      │                      │
         └──────────────────────┼──────────────────────┘
                                │
                                ▼
         ┌─────────────────────────────────────────────┐
         │              Redis (Docker)                  │
         │  • Agent Registry (HASH)                    │
         │  • Task Queues (LIST per role)              │
         │  • Bound to 127.0.0.1 only                  │
         └─────────────────────────────────────────────┘
                                │
                                ▼
         ┌─────────────────────────────────────────────┐
         │           /tmp/orc-agent/                   │
         │  • Task payloads stored as files            │
         │  • Human-debuggable markdown                │
         └─────────────────────────────────────────────┘
```

## Quick Start

### Installation

```bash
cd ~/.claude/orc-agent
./scripts/install.sh
```

### Usage

1. **Open iTerm2 tabs** for each agent you want to run

2. **Register each agent** with a role:
   ```
   /register-agent feature
   /register-agent frontend
   /register-agent test
   ```

3. **Send tasks between agents**:
   ```
   /send-task frontend "Write tests for the UserCard component"
   ```

4. **Complete tasks** when done:
   ```
   /task-complete
   ```

## Skills

### `/register-agent <role>`
Register the current Claude Code session as an agent with a specific role.

**Example roles:** `feature`, `frontend`, `backend`, `test`, `docs`, `review`

### `/send-task <role> "<task>"`
Send a task to another agent. You'll be prompted to provide:
- Session context (what you've been working on)
- Relevant code snippets
- Related files

Git context (branch, worktree, commits) is captured automatically.

### `/task-complete`
Signal that you've finished the current task. Sets your agent state to IDLE so you can receive new tasks.

## CLI Commands

```bash
orcctl list          # List registered agents and their states
orcctl status        # Show system health and queue depths
orcctl send <role> <message>  # Send a task manually
orcctl logs          # View wrapper logs
orcctl clean         # Remove old task files
```

## Task Payload Format

Tasks are stored as markdown files in `/tmp/orc-agent/`:

```markdown
# Task: Write tests for UserCard
From: feature-agent
Timestamp: 2024-02-05T12:00:00Z

## Git Context
- **Branch:** feature/user-card
- **Worktree:** /path/to/project
- **Recent Commits:**
  - abc1234: Add UserCard component

## Session Context
Built UserCard component with avatar and status badge support.

## Code Snippets

### app/components/UserCard.tsx
\`\`\`tsx
export function UserCard({ user }) {
  return <div>...</div>;
}
\`\`\`

## Related Files
- app/components/UserCard.tsx
- app/types/user.ts
```

## Configuration

### Redis
Redis runs in Docker, bound to `127.0.0.1:6379` only (not network accessible).

Start/stop Redis:
```bash
cd ~/.claude/orc-agent
docker-compose up -d   # Start
docker-compose down    # Stop
```

### Logs
Logs are stored in `~/.claude/orc-agent/logs/`

## Troubleshooting

**Redis not connecting:**
```bash
docker-compose up -d
redis-cli -h 127.0.0.1 ping
```

**Agent not receiving tasks:**
1. Check registration: `orcctl list`
2. Check queue: `orcctl status`
3. Verify iTerm2 session is valid

**Task file not found:**
Check `/tmp/orc-agent/` exists and has correct permissions.

## Security

- Redis is bound to `127.0.0.1` only - not accessible from network
- Task files are stored locally in `/tmp/orc-agent/`
- No data leaves your machine

## Uninstall

```bash
./scripts/uninstall.sh
```

## License

MIT
