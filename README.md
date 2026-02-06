# OrcAgent

Multi-instance Claude Code orchestration. Run multiple Claude Code agents in separate iTerm2 windows and coordinate them via Redis.

## Prerequisites

- **macOS** (required for iTerm2 + AppleScript)
- **iTerm2** - [Download here](https://iterm2.com/)
- **Docker Desktop** - [Download here](https://www.docker.com/products/docker-desktop/)
- **Claude Code CLI** - `npm install -g @anthropic-ai/claude-code`

## Installation

### 1. Clone the repo

```bash
git clone https://github.com/johnfelixespinosa/OrcAgent.git ~/.claude/orc-agent
```

### 2. Start Redis

```bash
cd ~/.claude/orc-agent
docker-compose up -d
```

Verify it's running:
```bash
redis-cli -h 127.0.0.1 ping
# Should return: PONG
```

### 3. Create the task directory

```bash
mkdir -p /tmp/orc-agent
```

### 4. Symlink the skills

```bash
mkdir -p ~/.claude/skills
ln -sf ~/.claude/orc-agent/skills/register-agent ~/.claude/skills/
ln -sf ~/.claude/orc-agent/skills/send-task ~/.claude/skills/
ln -sf ~/.claude/orc-agent/skills/task-complete ~/.claude/skills/
```

### 5. Configure Claude Code settings

Open your global Claude Code settings:
```bash
# Create if it doesn't exist
touch ~/.claude/settings.json

# Open in your editor
code ~/.claude/settings.json
# or: nano ~/.claude/settings.json
# or: vim ~/.claude/settings.json
```

Add or merge the following (replace `YOUR_USERNAME` with your actual macOS username):

```json
{
  "permissions": {
    "allow": [
      "Read",
      "Write",
      "Edit",
      "MultiEdit",
      "Glob",
      "Grep",
      "WebFetch",
      "WebSearch",
      "Task",
      "NotebookEdit",
      "mcp__*",
      "Bash"
    ],
    "deny": [
      "Bash(rm -rf *)",
      "Bash(rm -r *)",
      "Bash(git push --force*)",
      "Bash(git reset --hard*)",
      "Bash(git clean -f*)"
    ]
  },
  "hooks": {
    "SessionEnd": [
      {
        "matcher": "*",
        "hooks": [
          {
            "type": "command",
            "command": "/Users/YOUR_USERNAME/.claude/orc-agent/scripts/deregister.sh"
          }
        ]
      }
    ]
  }
}
```

**What this does:**
- `permissions.allow` - Lets agents work autonomously without prompts
- `permissions.deny` - Blocks destructive commands (recursive delete, force push)
- `hooks.SessionEnd` - Auto-removes agents from Redis when their Claude session exits

### 6. Update script paths

The scripts contain hardcoded paths. Update them for your username:

```bash
# Find and replace YOUR_USERNAME in all skill files
cd ~/.claude/orc-agent
sed -i '' "s|/Users/johnespinosa|/Users/$(whoami)|g" skills/*/skill.md
```

### 7. Grant iTerm2 permissions

OrcAgent uses AppleScript to inject messages into iTerm2 windows. You need to:

1. Open **System Preferences** → **Privacy & Security** → **Accessibility**
2. Add **iTerm2** to the allowed apps
3. If prompted by macOS when running OrcAgent, click "Allow"

## Usage

### Start agents

Open 2-3 separate iTerm2 **windows** (not tabs). In each window:

```bash
cd /path/to/your/project
claude
```

Then register each agent with a role:

```
/register-agent
```

You'll be prompted to choose a role:
- `main` - Primary orchestrator
- `feature` - Implements features
- `test` - Writes tests
- `research` - Explores codebases, gathers info
- `frontend` - UI/UX work
- `backend` - API/database work
- `reviewer` - Code review

### Send tasks between agents

From the main agent:
```
/send-task test "Write tests for the UserCard component"
```

The test agent will:
1. Receive the message automatically
2. Read the task file from `/tmp/orc-agent/`
3. Work on the task
4. Run `/task-complete` when done

### Check agent status

```bash
redis-cli -h 127.0.0.1 HGETALL agent:states
```

## How It Works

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
         │              Redis (localhost)              │
         │  • agent:states - which agents are idle     │
         │  • agent:<role> - session IDs, directories  │
         └─────────────────────────────────────────────┘
                                │
                                ▼
         ┌─────────────────────────────────────────────┐
         │           /tmp/orc-agent/                   │
         │  • Task files as markdown                   │
         │  • Human-readable, debuggable               │
         └─────────────────────────────────────────────┘
```

1. **Registration** - Agent stores its iTerm2 session ID in Redis
2. **Send task** - Creates a markdown file in `/tmp/orc-agent/`, then uses AppleScript to inject the message into the target agent's terminal
3. **Receive task** - Agent reads the task file and works autonomously
4. **Complete task** - Agent updates Redis state to IDLE

## Skills Reference

| Skill | Description |
|-------|-------------|
| `/register-agent` | Register this Claude session with a role |
| `/send-task <role> "<task>"` | Send a task to another agent |
| `/task-complete` | Signal task completion, set state to IDLE |

## Debugging

```bash
# List all registered agents
redis-cli -h 127.0.0.1 HGETALL agent:states

# Check a specific agent's metadata
redis-cli -h 127.0.0.1 HGETALL agent:test

# View task files
ls -la /tmp/orc-agent/

# Read a task file
cat /tmp/orc-agent/<uuid>.md

# Clear all agents (reset)
~/.claude/orc-agent/scripts/cleanup-agents.sh --all

# Check Redis is running
docker ps | grep redis
```

## Troubleshooting

### "Redis connection refused"
```bash
cd ~/.claude/orc-agent
docker-compose up -d
```

### Agent not receiving messages
1. Check the agent is registered: `redis-cli -h 127.0.0.1 HGETALL agent:states`
2. Verify iTerm2 window is open (not minimized)
3. Check iTerm2 has Accessibility permissions

### Still getting permission prompts
- Make sure you're editing `~/.claude/settings.json` (global), not `.claude/settings.local.json` (project)
- Restart Claude Code after changing settings
- Check paths use your actual username, not `YOUR_USERNAME`

### AppleScript errors
- Use iTerm2, not Terminal.app
- Use separate windows, not tabs
- Grant Accessibility permissions to iTerm2

### Task file not found
```bash
mkdir -p /tmp/orc-agent
chmod 755 /tmp/orc-agent
```

## Uninstall

```bash
# Stop Redis
cd ~/.claude/orc-agent
docker-compose down

# Remove skills
rm ~/.claude/skills/register-agent
rm ~/.claude/skills/send-task
rm ~/.claude/skills/task-complete

# Remove the repo
rm -rf ~/.claude/orc-agent

# Remove the SessionEnd hook from ~/.claude/settings.json manually
```

## License

MIT
