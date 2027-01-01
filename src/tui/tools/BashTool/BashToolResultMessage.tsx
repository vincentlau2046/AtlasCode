import React, { useMemo } from 'react';
import {
  extractSandboxViolationsBlock,
  removeSandboxViolationTags,
} from 'src/tui/sandboxCompat';
import { KeyboardShortcutHint } from '../../components/design-system/KeyboardShortcutHint.js';
import { MessageResponse } from '../../components/MessageResponse.js';
import { OutputLine } from '../../components/shell/OutputLine.js';
import { ShellTimeDisplay } from '../../components/shell/ShellTimeDisplay.js';
import { Box, Text } from '../../ink.js';
import type { BashDisplayResult } from './BashTool.js';
type Props = {
  content: Partial<BashDisplayResult>;
  verbose: boolean;
  timeoutMs?: number;
};

// Pattern to match "Shell cwd was reset to <path>" message
// Use (?:^|\n) to match either start of string or after a newline
const SHELL_CWD_RESET_PATTERN = /(?:^|\n)(Shell cwd was reset to .+)$/;

/**
 * Strip the sandbox-violations annotation from stderr (tag grammar owned by
 * core/sandbox/violationText.ts — the display-side half of the contract).
 */
function extractSandboxViolations(stderr: string): {
  cleanedStderr: string;
} {
  if (!extractSandboxViolationsBlock(stderr).present) {
    return {
      cleanedStderr: stderr
    };
  }

  // Remove the sandbox violations section from stderr
  const cleanedStderr = removeSandboxViolationTags(stderr).trim();
  return {
    cleanedStderr
  };
}

/**
 * Extracts the "Shell cwd was reset" warning message from stderr
 * Returns the cleaned stderr and the warning message separately
 */
function extractCwdResetWarning(stderr: string): {
  cleanedStderr: string;
  cwdResetWarning: string | null;
} {
  const match = stderr.match(SHELL_CWD_RESET_PATTERN);
  if (!match) {
    return {
      cleanedStderr: stderr,
      cwdResetWarning: null
    };
  }

  // Extract the warning message from capture group 1
  const cwdResetWarning = match[1] ?? null;
  // Remove the warning from stderr (replace the full match)
  const cleanedStderr = stderr.replace(SHELL_CWD_RESET_PATTERN, '').trim();
  return {
    cleanedStderr,
    cwdResetWarning
  };
}
export default function BashToolResultMessage({ content, verbose, timeoutMs }: Props) {
  const {
    stdout = '',
    stderr: rawStderr = '',
    exitCode,
    interrupted,
    isImage,
    returnCodeInterpretation,
    noOutputExpected,
    backgroundTaskId,
  } = content;
  const { cleanedStderr: stderr, cwdResetWarning } = useMemo(
    () => extractCwdResetWarning(extractSandboxViolations(rawStderr).cleanedStderr),
    [rawStderr],
  );
  // Older transcripts used "interrupted" for every nonzero exit. Show the
  // recorded exit code and leave the separate user interruption receipt intact.
  const status = typeof exitCode === 'number' && exitCode !== 0
    ? `Exit code ${exitCode}`
    : interrupted ? 'Command interrupted or timed out' : undefined;
  const hasStderr = stderr.trim() !== '';

  if (isImage) {
    return <MessageResponse height={1}><Text dimColor>[Image data detected and sent to Claude]</Text></MessageResponse>;
  }

  return <Box flexDirection="column">
    {stdout !== '' && <OutputLine content={stdout} verbose={verbose} />}
    {hasStderr && <OutputLine content={stderr} verbose={verbose} isError />}
    {cwdResetWarning && <MessageResponse><Text dimColor>{cwdResetWarning}</Text></MessageResponse>}
    {status && <MessageResponse height={1}><Text color="error">{status}</Text></MessageResponse>}
    {stdout === '' && !hasStderr && !cwdResetWarning &&
      (backgroundTaskId || returnCodeInterpretation || !status) &&
      <MessageResponse height={1}><Text dimColor>
        {backgroundTaskId
          ? <>Running in the background{' '}<KeyboardShortcutHint shortcut="↓" action="manage" parens /></>
          : returnCodeInterpretation || (noOutputExpected ? 'Done' : '(No output)')}
      </Text></MessageResponse>}
    {!!timeoutMs && <MessageResponse><ShellTimeDisplay timeoutMs={timeoutMs} /></MessageResponse>}
  </Box>;
}
