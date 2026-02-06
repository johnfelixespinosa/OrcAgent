#!/bin/bash
set -e

ORC_AGENT_DIR="$HOME/.claude/orc-agent"
TMP_DIR="/tmp/orc-agent"
LOG_DIR="$ORC_AGENT_DIR/logs"

echo "Installing OrcAgent..."
echo "======================"

# Create directories
echo "Creating directories..."
mkdir -p "$TMP_DIR"
chmod 755 "$TMP_DIR"
mkdir -p "$LOG_DIR"

# Check for Node.js
echo "Checking Node.js..."
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "ERROR: Node.js 18+ required. Found version $NODE_VERSION"
    exit 1
fi
echo "Node.js version: $(node -v)"

# Check for Docker
echo "Checking Docker..."
if ! command -v docker &> /dev/null; then
    echo "ERROR: Docker is not installed. Please install Docker Desktop first."
    exit 1
fi

if ! docker info &> /dev/null; then
    echo "ERROR: Docker daemon is not running. Please start Docker Desktop."
    exit 1
fi
echo "Docker is available"

# Install npm dependencies
echo "Installing npm dependencies..."
cd "$ORC_AGENT_DIR"
npm install

# Build TypeScript
echo "Building TypeScript..."
npm run build

# Make CLI executable
chmod +x dist/cli.js
chmod +x dist/agent-wrapper.js

# Create symlinks for CLI
echo "Creating orcctl symlink..."
if [ -L /usr/local/bin/orcctl ]; then
    rm /usr/local/bin/orcctl
fi
ln -sf "$ORC_AGENT_DIR/dist/cli.js" /usr/local/bin/orcctl 2>/dev/null || {
    echo "Note: Could not create /usr/local/bin/orcctl symlink (requires sudo)"
    echo "You can run: sudo ln -sf $ORC_AGENT_DIR/dist/cli.js /usr/local/bin/orcctl"
}

# Start Redis
echo "Starting Redis container..."
cd "$ORC_AGENT_DIR"
docker-compose up -d

# Wait for Redis to be ready
echo "Waiting for Redis..."
for i in {1..10}; do
    if redis-cli -h 127.0.0.1 ping &> /dev/null; then
        echo "Redis is ready!"
        break
    fi
    if [ $i -eq 10 ]; then
        echo "WARNING: Redis did not respond in time. Check docker logs."
    fi
    sleep 1
done

# Verify Redis is bound to localhost only
echo ""
echo "Security check..."
if netstat -an | grep -q "0.0.0.0:6379"; then
    echo "WARNING: Redis appears to be bound to 0.0.0.0 instead of 127.0.0.1"
    echo "         This is a security risk. Please check docker-compose.yml"
else
    echo "Redis is correctly bound to localhost only"
fi

# Symlink skills
echo ""
echo "Setting up skills..."
mkdir -p "$HOME/.claude/skills"
ln -sf "$ORC_AGENT_DIR/skills/register-agent.md" "$HOME/.claude/skills/"
ln -sf "$ORC_AGENT_DIR/skills/send-task.md" "$HOME/.claude/skills/"
ln -sf "$ORC_AGENT_DIR/skills/task-complete.md" "$HOME/.claude/skills/"
echo "Skills symlinked to ~/.claude/skills/"

echo ""
echo "Installation complete!"
echo "======================"
echo ""
echo "Quick Start:"
echo "  1. Open iTerm2 tabs for each agent"
echo "  2. In each tab, run: /register-agent <role>"
echo "  3. Use /send-task <role> <task> to delegate work"
echo "  4. Run /task-complete when done with a task"
echo ""
echo "CLI Commands:"
echo "  orcctl list    - List registered agents"
echo "  orcctl status  - Show system status"
echo "  orcctl send    - Send a task manually"
echo "  orcctl logs    - View wrapper logs"
echo "  orcctl clean   - Clean old task files"
echo ""
