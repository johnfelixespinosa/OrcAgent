# OrcAgent - Project Context & Technical Reference

> This document captures the full context of the OrcAgent project for future reference.

## Overview

**OrcAgent** is a multi-instance Claude Code orchestration system that coordinates multiple Claude Code agents running in separate iTerm2 terminal windows via Redis queues.

**Problem it solves:** When running 5-6 Claude Code terminals simultaneously, it's easy to:
- Lose context across windows
- Prompt the wrong window with the wrong task
- Try to do too much at once

**Solution:** Agents register with roles and can dispatch tasks to each other. Each agent knows its role and works autonomously.

## Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│ iTerm2 Window   │    │ iTerm2 Window   │    │ iTerm2 Window   │
│ Claude Code     │    │ Claude Code     │    │ Claude Code     │
│ role: "main"    │    │ role: "test"    │    │ role: "research"│
└────────┬────────┘    └────────┬────────┘    └────────┬────────┘
         │                      │                      │
         └──────────────────────┼──────────────────────┘
                                │
                    AppleScript injection
                                │
                                ▼
         ┌─────────────────────────────────────────────┐
         │              Redis (localhost:6379)         │
         │  • agent:states - HASH of role → idle/busy  │
         │  • agent:<role> - HASH with sessionId, cwd  │
         └─────────────────────────────────────────────┘
                                │
                                ▼
         ┌─────────────────────────────────────────────┐
         │           /tmp/orc-agent/                   │
         │  • Task files as markdown (<uuid>.md)       │
         │  • Human-readable, debuggable               │
         └─────────────────────────────────────────────┘
```

## Components

### Scripts (`~/.claude/orc-agent/scripts/`)

| Script | Purpose |
|--------|---------|
| `register.sh` | Register agent with role, store session ID in Redis |
| `send-task.sh` | Create task file, push to Redis, deliver via AppleScript |
| `task-complete.sh` | Mark agent as IDLE in Redis |
| `deregister.sh` | Remove agent from Redis (called by SessionEnd hook) |
| `cleanup-agents.sh` | Manual utility to list/remove all agents |
| `approve.sh` | Approve a pending permission request (experimental) |
| `deny.sh` | Deny a pending permission request (experimental) |
| `request-approval.sh` | Request approval from main agent (experimental) |

### Skills (`~/.claude/orc-agent/skills/`)

| Skill | Description |
|-------|-------------|
| `/register-agent` | Prompts for role selection, registers agent |
| `/send-task` | Intelligently routes tasks to appropriate agent |
| `/task-complete` | Signals task completion |
| `/approve <id>` | Approve pending request (experimental) |
| `/deny <id>` | Deny pending request (experimental) |

### Agent Roles

| Role | Description | Task Keywords |
|------|-------------|---------------|
| `main` | Primary orchestrator | - |
| `feature` | Implements features | implement, build, add |
| `test` | Writes tests | test, spec, coverage, TDD |
| `research` | Explores codebases | research, find, explore, analyze |
| `frontend` | UI/UX work | UI, CSS, component, React |
| `backend` | API/database | API, database, model, controller |
| `reviewer` | Code review | review, audit, code quality |

## How It Works

### 1. Registration
```bash
/register-agent
# User selects role (e.g., "test")
# Script stores in Redis:
#   HSET agent:states "test" "idle"
#   HSET agent:test sessionId "w0t0p0:UUID" cwd "/path/to/project"
```

### 2. Send Task
```bash
/send-task test "write tests for UserCard"
# 1. Creates /tmp/orc-agent/<uuid>.md with task details
# 2. RPUSH queue:test <task-json>
# 3. Gets test agent's session ID from Redis
# 4. Extracts UUID from session ID (w0t0p0:UUID → UUID)
# 5. AppleScript injects message into that iTerm2 session
# 6. AppleScript presses Enter to submit
```

### 3. AppleScript Injection
```applescript
tell application "iTerm2"
  repeat with w in windows
    repeat with t in tabs of w
      repeat with s in sessions of t
        if id of s is "UUID" then
          tell s
            write text "message" without newline
          end tell
          delay 0.5
          tell s
            write text ""  -- sends Enter
          end tell
        end if
      end repeat
    end repeat
  end repeat
end tell
```

### 4. Task Completion
```bash
/task-complete
# Finds own role by session ID
# HSET agent:states "test" "idle"
```

### 5. Auto-Deregistration
When a Claude session exits, the `SessionEnd` hook runs `deregister.sh` which removes the agent from Redis.

## Claude Code Settings

### File Locations

| File | Scope | Purpose |
|------|-------|---------|
| `~/.claude/settings.json` | Global (all projects) | Permissions, hooks |
| `~/.claude/settings.local.json` | User local | Personal overrides |
| `.claude/settings.json` | Project | Project-specific |
| `.claude/settings.local.json` | Project + user | Personal project overrides |

**Key insight:** For OrcAgent, permissions MUST go in `~/.claude/settings.json` (global) to work across all projects.

### Permission Format

```json
{
  "permissions": {
    "allow": [
      "Bash",                           // All bash commands
      "Read",                           // All file reads
      "Write",                          // All file writes
      "Edit",                           // All file edits
      "mcp__*",                         // All MCP tools
      "WebFetch",                       // Web fetching
      "WebSearch",                      // Web searching
      "Task"                            // Subagent spawning
    ],
    "deny": [
      "Bash(rm -rf *)",                 // Recursive delete
      "Bash(rm -r *)",                  // Recursive delete
      "Bash(git push --force*)",        // Force push
      "Bash(git reset --hard*)",        // Hard reset
      "Bash(git clean -f*)"             // Force clean
    ]
  }
}
```

### Permission Syntax Lessons Learned

| Pattern | Meaning |
|---------|---------|
| `Bash` | All bash commands |
| `Bash(command *)` | Command with any arguments |
| `Bash(command)` | Command with no arguments |
| `Read` | All file reads |
| `Read(//path/**)` | Files under absolute path (note `//` for absolute) |
| `Read(/path/**)` | Files relative to settings file |
| `mcp__*` | All MCP tools |

**Critical gotchas:**
- Use `//` prefix for absolute paths in Read/Write/Edit
- macOS `/tmp` symlinks to `/private/tmp` - need both in permissions
- `settings.json` is global, `settings.local.json` is project-scoped
- Use space before `*` for arguments (e.g., `Bash(cmd *)`) not `:*`

### SessionEnd Hook

```json
{
  "hooks": {
    "SessionEnd": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "/Users/USERNAME/.claude/orc-agent/scripts/deregister.sh"
          }
        ]
      }
    ]
  }
}
```

## Security Model

### Why OrcAgent Doesn't Need Bash Accessibility Permissions

**Problem with Ghostty/generic approach:**
```applescript
tell application "System Events"
    keystroke "t" using command down  -- simulates keyboard
```
This requires accessibility permissions for bash, which is a security risk.

**OrcAgent's approach with iTerm2:**
```applescript
tell application "iTerm2"
    tell session id "UUID"
        write text "message"  -- native API
```
This uses iTerm2's native AppleScript dictionary - no `System Events`, no keystroke simulation, no accessibility permissions for bash needed.

**Security isolation:** iTerm2 handles text injection internally through its AppleScript API, not through keyboard simulation.

### Redis Security

- Bound to `127.0.0.1` only (not network accessible)
- No authentication (localhost only)
- Task files stored locally in `/tmp/orc-agent/`

## Intelligent Task Routing

The `/send-task` skill analyzes task descriptions to auto-route:

| Keywords | Routes to |
|----------|-----------|
| test, spec, coverage, TDD | `test` |
| UI, CSS, component, React, Tailwind | `frontend` |
| API, database, model, controller | `backend` |
| research, explore, investigate | `research` |
| review, audit, code quality | `reviewer` |
| implement, build, feature | `feature` |

**Behavior:**
1. Clear match + agent registered → auto-routes
2. Multiple matches → prompts user to choose
3. No match → prompts user to choose from all registered

## Experimental Features

### Approval Forwarding (Not Fully Implemented)

Infrastructure exists for forwarding permission prompts from worker agents to main:
- `request-approval.sh` - Worker sends request, polls for response
- `approve.sh` / `deny.sh` - Main responds
- `/approve` and `/deny` skills

**Status:** Scripts exist but not wired into Claude Code's permission system. The permissive model (allow most operations globally) was chosen instead.

**Challenge:** Claude Code's `PreToolUse` hook runs *before* permission checks, not *when* prompts appear, making interception difficult.

## Future Considerations

### Ghostty Support

**Status:** Not implemented - Ghostty lacks native AppleScript API

**Research findings:**
- Official Ghostty uses `System Events` keystrokes (requires bash accessibility permissions)
- [kkilchrist/ghostty-applescript](https://github.com/kkilchrist/ghostty-applescript) fork adds proper AppleScript with UUID-based session targeting
- Not merged into official Ghostty yet
- [Discussion #2353](https://github.com/ghostty-org/ghostty/discussions/2353) tracks scripting API progress

**When to revisit:** Once Ghostty merges AppleScript support or provides IPC mechanism.

### tmux Alternative

Could implement session targeting via tmux instead of iTerm2 AppleScript. Would work with any terminal (Ghostty, Terminal.app, Alacritty).

### Agent Teams / Swarms

Anthropic released official agent teams feature. May make OrcAgent obsolete or could integrate with it.

## Debugging Commands

```bash
# List registered agents
redis-cli -h 127.0.0.1 HGETALL agent:states

# Check specific agent
redis-cli -h 127.0.0.1 HGETALL agent:test

# View task files
ls -la /tmp/orc-agent/

# Read a task file
cat /tmp/orc-agent/<uuid>.md

# Clear all agents
~/.claude/orc-agent/scripts/cleanup-agents.sh --all

# Check Redis
docker ps | grep redis
redis-cli -h 127.0.0.1 ping
```

## Repository Structure

```
~/.claude/orc-agent/
├── README.md                 # Installation & usage guide
├── CONTEXT.md                # This file - full project context
├── CLAUDE.md                 # Instructions for Claude agents
├── docker-compose.yml        # Redis container
├── settings-template.json    # Template for user settings
├── scripts/
│   ├── register.sh
│   ├── send-task.sh
│   ├── task-complete.sh
│   ├── deregister.sh
│   ├── cleanup-agents.sh
│   ├── approve.sh
│   ├── deny.sh
│   └── request-approval.sh
├── skills/
│   ├── register-agent/skill.md
│   ├── send-task/skill.md
│   ├── task-complete/skill.md
│   ├── approve/skill.md
│   └── deny/skill.md
└── src/                      # TypeScript source (not actively used)
```

## Key Learnings

1. **Settings scope matters** - Global permissions go in `~/.claude/settings.json`, not `settings.local.json`

2. **Path format for permissions** - Use `//` for absolute paths, `Bash(cmd *)` with space not `:*`

3. **macOS symlinks** - `/tmp` → `/private/tmp`, need both paths in permissions

4. **iTerm2 security advantage** - Native AppleScript API doesn't need accessibility permissions for bash

5. **Session ID format** - `$ITERM_SESSION_ID` returns `w0t0p0:UUID`, AppleScript needs just `UUID`

6. **Permissive > approval forwarding** - Easier to allow most operations than intercept permission prompts

7. **Skills need absolute paths** - Can't use `~` in skill bash commands for permission matching

---

*Last updated: February 2025*
*GitHub: [johnfelixespinosa/OrcAgent](https://github.com/johnfelixespinosa/OrcAgent)*
