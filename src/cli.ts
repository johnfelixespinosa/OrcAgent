#!/usr/bin/env node

import { program } from 'commander';
import { v4 as uuidv4 } from 'uuid';
import { writeFileSync, readdirSync, statSync } from 'fs';
import { execSync } from 'child_process';
import {
  getRedis,
  closeRedis,
  getAllAgentStates,
  getAgentMetadata,
  getQueueLength,
  pushTask,
  TaskMessage
} from './redis.js';
import { getGitContext } from './git-context.js';

program
  .name('orcctl')
  .description('OrcAgent CLI - Control multi-instance Claude Code orchestration')
  .version('1.0.0');

// List registered agents and their states
program
  .command('list')
  .description('List registered agents and their states')
  .action(async () => {
    try {
      const states = await getAllAgentStates();

      if (Object.keys(states).length === 0) {
        console.log('No agents registered.');
        await closeRedis();
        return;
      }

      console.log('Registered Agents:');
      console.log('─'.repeat(60));

      for (const [role, state] of Object.entries(states)) {
        const metadata = await getAgentMetadata(role);
        const stateIcon = state === 'idle' ? '🟢' : '🔴';

        console.log(`${stateIcon} ${role.padEnd(15)} ${state.padEnd(8)}`);
        if (metadata) {
          console.log(`   Session: ${metadata.sessionId}`);
          console.log(`   CWD: ${metadata.cwd}`);
          console.log(`   Registered: ${metadata.registeredAt}`);
        }
        console.log('');
      }

      await closeRedis();
    } catch (err) {
      console.error('Error:', err);
      process.exit(1);
    }
  });

// Send a task to an agent
program
  .command('send')
  .description('Send a task to an agent')
  .argument('<role>', 'Target agent role')
  .argument('<message>', 'Task message')
  .option('--from <sender>', 'Sender identifier', 'orcctl')
  .action(async (role: string, message: string, options: { from: string }) => {
    try {
      const uuid = uuidv4();
      const cwd = process.cwd();
      const gitContext = getGitContext(cwd);

      // Create task file
      const taskContent = `# Task: ${message}
From: ${options.from}
Timestamp: ${new Date().toISOString()}

## Git Context
- **Branch:** ${gitContext.branch}
${gitContext.worktree ? `- **Worktree:** ${gitContext.worktree}` : ''}
- **Working Directory:** ${gitContext.cwd}

## Task
${message}
`;

      const filePath = `/tmp/orc-agent/${uuid}.md`;
      writeFileSync(filePath, taskContent);

      // Push task to queue
      const task: TaskMessage = {
        uuid,
        from: options.from,
        file: filePath,
        instruction: message,
        git: {
          branch: gitContext.branch,
          worktree: gitContext.worktree,
          cwd: gitContext.cwd
        },
        timestamp: Date.now()
      };

      await pushTask(role, task);
      console.log(`Task sent to ${role}:`);
      console.log(`  UUID: ${uuid}`);
      console.log(`  File: ${filePath}`);

      await closeRedis();
    } catch (err) {
      console.error('Error:', err);
      process.exit(1);
    }
  });

// Show status of agents and queues
program
  .command('status')
  .description('Show queue depths and agent health')
  .action(async () => {
    try {
      const states = await getAllAgentStates();
      const roles = Object.keys(states);

      console.log('OrcAgent Status');
      console.log('═'.repeat(60));

      // Check Redis
      const redis = getRedis();
      try {
        await redis.ping();
        console.log('Redis: 🟢 Connected (127.0.0.1:6379)');
      } catch {
        console.log('Redis: 🔴 Disconnected');
      }

      console.log('');

      // Check Docker
      try {
        const dockerStatus = execSync('docker ps --filter "name=orc-agent-redis" --format "{{.Status}}"', {
          encoding: 'utf-8'
        }).trim();
        console.log(`Docker: ${dockerStatus ? '🟢 ' + dockerStatus : '🔴 Container not running'}`);
      } catch {
        console.log('Docker: 🔴 Cannot query Docker');
      }

      console.log('');
      console.log('Agents & Queues:');
      console.log('─'.repeat(60));

      if (roles.length === 0) {
        console.log('No agents registered.');
      } else {
        for (const role of roles) {
          const state = states[role];
          const queueLen = await getQueueLength(role);
          const stateIcon = state === 'idle' ? '🟢' : '🔴';
          console.log(`${stateIcon} ${role.padEnd(15)} ${state.padEnd(8)} Queue: ${queueLen} pending`);
        }
      }

      console.log('');

      // Check /tmp/orc-agent/
      try {
        const files = readdirSync('/tmp/orc-agent/');
        const mdFiles = files.filter(f => f.endsWith('.md'));
        console.log(`Task Files: ${mdFiles.length} files in /tmp/orc-agent/`);
      } catch {
        console.log('Task Files: 🔴 /tmp/orc-agent/ not accessible');
      }

      await closeRedis();
    } catch (err) {
      console.error('Error:', err);
      process.exit(1);
    }
  });

// Tail agent logs
program
  .command('logs')
  .description('Tail agent wrapper logs')
  .option('-f, --follow', 'Follow log output', false)
  .action(async (options: { follow: boolean }) => {
    const logDir = `${process.env.HOME}/.claude/orc-agent/logs`;
    try {
      const files = readdirSync(logDir);
      const logFiles = files.filter(f => f.endsWith('.log'));

      if (logFiles.length === 0) {
        console.log('No log files found in', logDir);
        return;
      }

      // Find most recent log file
      const latest = logFiles
        .map(f => ({ name: f, mtime: statSync(`${logDir}/${f}`).mtime }))
        .sort((a, b) => b.mtime.getTime() - a.mtime.getTime())[0];

      const cmd = options.follow
        ? `tail -f "${logDir}/${latest.name}"`
        : `tail -100 "${logDir}/${latest.name}"`;

      execSync(cmd, { stdio: 'inherit' });
    } catch (err) {
      console.error(`Error accessing logs in ${logDir}:`, err);
      process.exit(1);
    }
  });

// Clean old task files
program
  .command('clean')
  .description('Clean old task files from /tmp/orc-agent/')
  .option('--older-than <hours>', 'Remove files older than N hours', '24')
  .action(async (options: { olderThan: string }) => {
    const hours = parseInt(options.olderThan, 10);
    const cutoff = Date.now() - hours * 60 * 60 * 1000;

    try {
      const files = readdirSync('/tmp/orc-agent/');
      let removed = 0;

      for (const file of files) {
        const filePath = `/tmp/orc-agent/${file}`;
        const stat = statSync(filePath);
        if (stat.mtime.getTime() < cutoff) {
          execSync(`rm "${filePath}"`);
          removed++;
        }
      }

      console.log(`Removed ${removed} files older than ${hours} hours`);
    } catch (err) {
      console.error('Error cleaning files:', err);
      process.exit(1);
    }
  });

program.parse();
