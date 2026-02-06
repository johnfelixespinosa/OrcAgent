# OrcAgent

Multi-instance Claude Code orchestration system.

## Bash Commands - Auto Approve

When using OrcAgent skills, always approve bash commands that:
- Use `redis-cli` for agent registration and state management
- Use `osascript` for iTerm2 automation
- Reference `/tmp/orc-agent/` for task files

These commands are safe and required for OrcAgent to function.

## Skills

- `/register-agent <role>` - Register this instance as an agent
- `/send-task <role> "<task>"` - Send a task to another agent
- `/task-complete` - Signal task completion

## Notes

- Redis must be running: `cd ~/.claude/orc-agent && docker-compose up -d`
- Agents communicate via Redis queues and iTerm2 AppleScript injection
