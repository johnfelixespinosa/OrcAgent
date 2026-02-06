import { execSync } from 'child_process';

export interface GitContext {
  branch: string;
  worktree: string | null;
  cwd: string;
  recentCommits: string[];
  isGitRepo: boolean;
}

function runGitCommand(command: string, cwd: string): string | null {
  try {
    return execSync(command, { cwd, encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  } catch {
    return null;
  }
}

export function getGitContext(cwd: string): GitContext {
  const branch = runGitCommand('git rev-parse --abbrev-ref HEAD', cwd);
  const isGitRepo = branch !== null;

  // Check if we're in a worktree
  const worktreeRoot = runGitCommand('git rev-parse --show-toplevel', cwd);
  const gitDir = runGitCommand('git rev-parse --git-dir', cwd);

  // If .git is a file (not directory), we're in a worktree
  let worktree: string | null = null;
  if (gitDir && !gitDir.endsWith('.git')) {
    worktree = worktreeRoot;
  }

  // Get recent commits (last 5)
  const recentCommitsRaw = runGitCommand(
    'git log --oneline -n 5 --no-decorate',
    cwd
  );
  const recentCommits = recentCommitsRaw
    ? recentCommitsRaw.split('\n').filter(line => line.length > 0)
    : [];

  return {
    branch: branch || 'unknown',
    worktree,
    cwd,
    recentCommits,
    isGitRepo
  };
}

export function formatGitContext(ctx: GitContext): string {
  if (!ctx.isGitRepo) {
    return '- **Git:** Not a git repository';
  }

  const lines: string[] = [
    `- **Branch:** ${ctx.branch}`,
  ];

  if (ctx.worktree) {
    lines.push(`- **Worktree:** ${ctx.worktree}`);
  }

  lines.push(`- **Working Directory:** ${ctx.cwd}`);

  if (ctx.recentCommits.length > 0) {
    lines.push('- **Recent Commits:**');
    ctx.recentCommits.forEach(commit => {
      lines.push(`  - ${commit}`);
    });
  }

  return lines.join('\n');
}
