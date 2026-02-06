import { execSync } from 'child_process';

/**
 * Get the current iTerm2 session ID from environment or AppleScript
 */
export function getSessionId(): string | null {
  // First try environment variable
  const envSessionId = process.env.ITERM_SESSION_ID;
  if (envSessionId) {
    return envSessionId;
  }

  // Fallback to AppleScript
  try {
    const script = `
      tell application "iTerm2"
        tell current session of current tab of current window
          return id
        end tell
      end tell
    `;
    const result = execSync(`osascript -e '${script}'`, { encoding: 'utf-8' }).trim();
    return result || null;
  } catch {
    return null;
  }
}

/**
 * Inject text into an iTerm2 session
 */
export function injectText(sessionId: string, text: string): boolean {
  try {
    // Escape the text for AppleScript
    const escapedText = text
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n');

    const script = `
      tell application "iTerm2"
        tell session id "${sessionId}"
          write text "${escapedText}"
        end tell
      end tell
    `;

    execSync(`osascript -e '${script}'`, { stdio: 'pipe' });
    return true;
  } catch (err) {
    console.error('[iTerm] Failed to inject text:', err);
    return false;
  }
}

/**
 * Check if a session exists and is valid
 */
export function isSessionValid(sessionId: string): boolean {
  try {
    const script = `
      tell application "iTerm2"
        try
          tell session id "${sessionId}"
            return true
          end tell
        on error
          return false
        end try
      end tell
    `;
    const result = execSync(`osascript -e '${script}'`, { encoding: 'utf-8' }).trim();
    return result === 'true';
  } catch {
    return false;
  }
}

/**
 * Bring iTerm2 to front and focus the session
 */
export function focusSession(sessionId: string): boolean {
  try {
    const script = `
      tell application "iTerm2"
        activate
        tell session id "${sessionId}"
          select
        end tell
      end tell
    `;
    execSync(`osascript -e '${script}'`, { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}
