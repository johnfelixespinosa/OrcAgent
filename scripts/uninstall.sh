#!/bin/bash
set -e

ORC_AGENT_DIR="$HOME/.claude/orc-agent"

echo "Uninstalling OrcAgent..."
echo "========================"

# Stop Redis container
echo "Stopping Redis container..."
cd "$ORC_AGENT_DIR"
docker-compose down 2>/dev/null || true

# Remove Docker volume (optional - preserves data by default)
read -p "Remove Redis data volume? [y/N] " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    docker volume rm orc-agent-redis-data 2>/dev/null || true
    echo "Redis data volume removed"
else
    echo "Redis data volume preserved"
fi

# Remove CLI symlink
echo "Removing orcctl symlink..."
rm -f /usr/local/bin/orcctl 2>/dev/null || {
    echo "Note: Could not remove /usr/local/bin/orcctl (may require sudo)"
}

# Remove skill symlinks
echo "Removing skill symlinks..."
rm -f "$HOME/.claude/skills/register-agent.md"
rm -f "$HOME/.claude/skills/send-task.md"
rm -f "$HOME/.claude/skills/task-complete.md"

# Clean temp directory
echo "Cleaning temp directory..."
rm -rf /tmp/orc-agent

# Clean Redis agent data
read -p "Clear all agent registrations from Redis? [y/N] " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    # Start Redis temporarily to clear data
    docker-compose up -d 2>/dev/null || true
    sleep 2
    redis-cli -h 127.0.0.1 DEL agent:states 2>/dev/null || true
    redis-cli -h 127.0.0.1 KEYS "agent:*" | xargs -r redis-cli -h 127.0.0.1 DEL 2>/dev/null || true
    redis-cli -h 127.0.0.1 KEYS "queue:*" | xargs -r redis-cli -h 127.0.0.1 DEL 2>/dev/null || true
    docker-compose down 2>/dev/null || true
    echo "Agent data cleared"
fi

echo ""
echo "Uninstall complete!"
echo "==================="
echo ""
echo "The following were NOT removed:"
echo "  - $ORC_AGENT_DIR (the source code)"
echo "  - $ORC_AGENT_DIR/logs (log files)"
echo ""
echo "To fully remove OrcAgent, run:"
echo "  rm -rf $ORC_AGENT_DIR"
echo ""
