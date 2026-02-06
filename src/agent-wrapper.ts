#!/usr/bin/env node

import { readFileSync, existsSync } from 'fs';
import {
  getRedis,
  closeRedis,
  setAgentState,
  setAgentMetadata,
  popTask,
  TaskMessage
} from './redis.js';
import { getSessionId, injectText, isSessionValid } from './iterm.js';

const POLL_INTERVAL = 1000; // 1 second between queue checks

interface AgentConfig {
  role: string;
  sessionId: string;
  cwd: string;
}

function formatTaskMessage(task: TaskMessage, fileContent: string): string {
  return `--- Incoming Task from ${task.from} ---

${fileContent}

**When complete, run: /task-complete**
---`;
}

async function runAgent(config: AgentConfig): Promise<void> {
  console.log(`[Agent] Starting agent wrapper for role: ${config.role}`);
  console.log(`[Agent] Session ID: ${config.sessionId}`);
  console.log(`[Agent] Working directory: ${config.cwd}`);

  // Register agent
  await setAgentMetadata(config.role, {
    sessionId: config.sessionId,
    cwd: config.cwd,
    registeredAt: new Date().toISOString()
  });
  await setAgentState(config.role, 'idle');

  console.log(`[Agent] Registered and set to IDLE state`);
  console.log(`[Agent] Waiting for tasks on queue:${config.role}...`);

  // Main loop - BLPOP for tasks
  while (true) {
    try {
      // Check if session is still valid
      if (!isSessionValid(config.sessionId)) {
        console.error(`[Agent] Session ${config.sessionId} is no longer valid. Exiting.`);
        break;
      }

      // Block waiting for task (timeout after 30s to allow session checks)
      const task = await popTask(config.role, 30);

      if (!task) {
        // Timeout - loop back and check session validity
        continue;
      }

      console.log(`[Agent] Received task from ${task.from}: ${task.instruction}`);

      // Set state to busy
      await setAgentState(config.role, 'busy');

      // Read the task file
      if (!existsSync(task.file)) {
        console.error(`[Agent] Task file not found: ${task.file}`);
        await setAgentState(config.role, 'idle');
        continue;
      }

      const fileContent = readFileSync(task.file, 'utf-8');
      const message = formatTaskMessage(task, fileContent);

      // Inject message into Claude session
      console.log(`[Agent] Injecting task into session...`);
      const success = injectText(config.sessionId, message);

      if (!success) {
        console.error(`[Agent] Failed to inject task into session`);
        await setAgentState(config.role, 'idle');
        continue;
      }

      console.log(`[Agent] Task delivered. Waiting for /task-complete signal...`);

      // Note: The agent stays in 'busy' state until /task-complete is called
      // The /task-complete skill will set the state back to 'idle'

    } catch (err) {
      console.error(`[Agent] Error processing task:`, err);
      // On error, set back to idle and continue
      await setAgentState(config.role, 'idle');
    }
  }

  await closeRedis();
}

// Parse command line arguments
function parseArgs(): AgentConfig | null {
  const args = process.argv.slice(2);

  if (args.length < 1) {
    console.error('Usage: orc-agent <role> [--session <sessionId>] [--cwd <path>]');
    return null;
  }

  const role = args[0];
  let sessionId = getSessionId();
  let cwd = process.cwd();

  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--session' && args[i + 1]) {
      sessionId = args[++i];
    } else if (args[i] === '--cwd' && args[i + 1]) {
      cwd = args[++i];
    }
  }

  if (!sessionId) {
    console.error('[Agent] Could not determine iTerm2 session ID');
    console.error('       Set ITERM_SESSION_ID environment variable or run from iTerm2');
    return null;
  }

  return { role, sessionId, cwd };
}

// Main entry point
const config = parseArgs();
if (config) {
  runAgent(config).catch((err) => {
    console.error('[Agent] Fatal error:', err);
    process.exit(1);
  });
} else {
  process.exit(1);
}
