import * as React from 'react'
import { feature } from 'src/shared'
import { getPlatform } from 'src/kernel/utils/platform.js'
import { useTerminalSize } from '../../hooks/useTerminalSize.js'
import { Box, Text } from '../../ink.js'
import { isKeybindingCustomizationEnabled } from '../../keybindings/loadUserBindings.js'
import { useShortcutDisplay } from '../../keybindings/useShortcutDisplay.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../../services/analytics/growthbook.js'
import { getNewlineInstructions } from './utils.js'

function formatShortcut(shortcut: string): string {
  return shortcut.replace(/\+/g, ' + ')
}

type Props = {
  dimColor?: boolean
  gap?: number
  paddingX?: number
}

export function PromptInputHelpMenu({ dimColor, gap = 2, paddingX = 0 }: Props): React.ReactNode {
  const { columns } = useTerminalSize()
  const transcript = formatShortcut(useShortcutDisplay('app:toggleTranscript', 'Global', 'ctrl+o'))
  const tasks = formatShortcut(useShortcutDisplay('app:toggleTodos', 'Global', 'ctrl+t'))
  const undo = formatShortcut(useShortcutDisplay('chat:undo', 'Chat', 'ctrl+_'))
  const stash = formatShortcut(useShortcutDisplay('chat:stash', 'Chat', 'ctrl+s'))
  const cycleMode = formatShortcut(useShortcutDisplay('chat:cycleMode', 'Chat', 'shift+tab'))
  const model = formatShortcut(useShortcutDisplay('chat:modelPicker', 'Chat', 'alt+p'))
  const editor = formatShortcut(useShortcutDisplay('chat:externalEditor', 'Chat', 'ctrl+g'))
  const terminal = formatShortcut(useShortcutDisplay('app:toggleTerminal', 'Global', 'meta+j'))
  const paste = formatShortcut(useShortcutDisplay('chat:imagePaste', 'Chat', 'ctrl+v'))

  const shortcuts = [
    '! for bash mode',
    '/ for commands',
    '@ for file paths',
    '& for background',
    '/btw for side question',
    'double tap esc to clear input',
    `${cycleMode} to auto-accept edits`,
    `${transcript} for verbose output`,
    `${tasks} to toggle tasks`,
    getNewlineInstructions(),
    `${undo} to undo`,
    ...(getPlatform() === 'windows' ? [] : ['ctrl + z to suspend']),
    `${paste} to paste images`,
    `${model} to switch model`,
    `${stash} to stash prompt`,
    `${editor} to edit in $EDITOR`,
    ...(feature('TERMINAL_PANEL') && getFeatureValue_CACHED_MAY_BE_STALE('atlas_terminal_panel', false)
      ? [`${terminal} for terminal`] : []),
    ...(isKeybindingCustomizationEnabled() ? ['/keybindings to customize'] : []),
  ]

  // Reserve the surrounding pane's border and padding in /help.
  const availableWidth = Math.max(12, columns - 2 * paddingX - 8)
  const columnCount = availableWidth >= 108 ? 3 : availableWidth >= 50 ? 2 : 1
  const columnWidth = Math.floor((availableWidth - (columnCount - 1) * gap) / columnCount)
  const rowsPerColumn = Math.ceil(shortcuts.length / columnCount)

  return <Box paddingX={paddingX} gap={gap} flexShrink={0}>
    {Array.from({ length: columnCount }, (_, index) => (
      <Box key={index} width={columnWidth} flexDirection="column" flexShrink={0}>
        {shortcuts.slice(index * rowsPerColumn, (index + 1) * rowsPerColumn).map(shortcut => (
          <Text key={shortcut} dimColor={dimColor}>{shortcut}</Text>
        ))}
      </Box>
    ))}
  </Box>
}
