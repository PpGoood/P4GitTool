// Codex support is opt-in and off by default, so stable builds keep their current behavior.
// The test launcher sets P4GIT_ENABLE_CODEX=1 to enable it.
export function isCodexEnabled(): boolean {
  return process.env.P4GIT_ENABLE_CODEX === '1';
}
