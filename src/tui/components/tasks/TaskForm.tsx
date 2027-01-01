import React, { useRef, useState } from 'react'
import { errorMessage } from 'src/shared'
import { Box, Text, useInput } from '../../ink.js'
import TextInput from '../TextInput.js'

export type TaskText = { subject: string; description: string }
export type TaskEditBase = TaskText & { id: string; revision: number }

export function TaskForm({ editBase, columns, onSave, onClose }: {
  editBase?: TaskEditBase
  columns: number
  onSave: (values: TaskText, editBase?: TaskEditBase) => Promise<void>
  onClose: () => void
}): React.ReactNode {
  const [field, setField] = useState<keyof TaskText>('subject')
  const [values, setValues] = useState<TaskText>(() => ({
    subject: editBase?.subject ?? '',
    description: editBase?.description ?? '',
  }))
  const [cursorOffset, setCursorOffset] = useState(values.subject.length)
  const [failure, setFailure] = useState<string>()
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)

  function selectField(next: keyof TaskText) {
    setField(next)
    setCursorOffset(values[next].length)
  }

  async function submit() {
    if (savingRef.current) return
    const subject = values.subject.replace(/[\r\n]+/g, ' ').trim()
    if (!subject) {
      selectField('subject')
      setFailure('Enter a task title.')
      return
    }
    if (field === 'subject') {
      selectField('description')
      setFailure(undefined)
      return
    }

    savingRef.current = true
    setSaving(true)
    setFailure(undefined)
    try {
      await onSave({ subject, description: values.description }, editBase)
      onClose()
    } catch (error) {
      setFailure(errorMessage(error))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  useInput((_input, key, event) => {
    if (savingRef.current) return
    if (key.escape) {
      event.stopImmediatePropagation()
      onClose()
    } else if (key.tab) {
      event.stopImmediatePropagation()
      selectField(field === 'subject' ? 'description' : 'subject')
    }
  })

  return (
    <Box flexDirection="column">
      <Text bold>{editBase ? `Edit task #${editBase.id}` : 'New task'}</Text>
      <Text bold={field === 'subject'} wrap="truncate-end">Title{field === 'subject' ? '' : ` · ${values.subject}`}</Text>
      {field === 'subject' && <TextInput
        value={values.subject} onChange={subject => setValues(prev => ({ ...prev, subject }))}
        onSubmit={() => void submit()} cursorOffset={cursorOffset} onChangeCursorOffset={setCursorOffset}
        columns={columns} maxVisibleLines={1} multiline={false} focus={!saving} disableEscapeDoublePress
        placeholder="Task title"
      />}
      <Text bold={field === 'description'}>Description</Text>
      {field === 'description' && <TextInput
        value={values.description} onChange={description => setValues(prev => ({ ...prev, description }))}
        onSubmit={() => void submit()} cursorOffset={cursorOffset} onChangeCursorOffset={setCursorOffset}
        columns={columns} maxVisibleLines={3} multiline focus={!saving} disableEscapeDoublePress
        placeholder="Optional"
      />}
      {failure && <Text color="error" wrap="truncate-end">{failure}</Text>}
      <Text dimColor>{saving ? 'Saving…' : `Tab switch field · Enter ${field === 'subject' ? 'next' : 'save'} · Esc cancel`}</Text>
    </Box>
  )
}
