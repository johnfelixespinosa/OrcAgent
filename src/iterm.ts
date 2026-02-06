import { execSync } from 'child_process';

/**
 * Extract UUID from session ID (handles both "UUID" and "w0t0p0:UUID" formats)
 */
function extractUUID(sessionId: string): string {
  // If it contains a colon, extract the part after it
  const colonIndex = sessionId.indexOf(':');
  if (colonIndex !== -1) {
    return sessionId.substring(colonIndex + 1);
  }
  return sessionId;
}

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
 * Inject text into an iTerm2 session and submit it by pressing Enter
 */
export function injectText(sessionId: string, text: string): boolean {
  try {
    // Extract UUID from session ID (handles w0t0p0:UUID format)
    const uuid = extractUUID(sessionId);

    // Escape the text for AppleScript
    const escapedText = text
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n');

    // Find session by iterating through windows, write text without newline,
    // then use System Events to send Return key
    const script = `
      tell application "iTerm2"
        activate
        repeat with w in windows
          repeat with t in tabs of w
            repeat with s in sessions of t
              if id of s is "${uuid}" then
                tell s
                  select
                  write text "${escapedText}" without newline
                end tell
                delay 0.1
                tell application "System Events"
                  key code 36
                end tell
                return "sent"
              end if
            end repeat
          end repeat
        end repeat
        return "not found"
      end tell
    `;

    const result = execSync(`osascript -e '${script}'`, { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
    if (result === 'not found') {
      console.error('[iTerm] Session not found:', sessionId);
      return false;
    }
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
    const uuid = extractUUID(sessionId);
    const script = `
      tell application "iTerm2"
        repeat with w in windows
          repeat with t in tabs of w
            repeat with s in sessions of t
              if id of s is "${uuid}" then
                return true
              end if
            end repeat
          end repeat
        end repeat
        return false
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
    const uuid = extractUUID(sessionId);
    const script = `
      tell application "iTerm2"
        activate
        repeat with w in windows
          repeat with t in tabs of w
            repeat with s in sessions of t
              if id of s is "${uuid}" then
                tell s
                  select
                end tell
                return true
              end if
            end repeat
          end repeat
        end repeat
        return false
      end tell
    `;
    const result = execSync(`osascript -e '${script}'`, { encoding: 'utf-8' }).trim();
    return result === 'true';
  } catch {
    return false;
  }
}
