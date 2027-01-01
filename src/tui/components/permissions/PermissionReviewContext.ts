import { createContext, type RefObject } from 'react'
import type { ScrollBoxHandle } from '../../ink/components/ScrollBox.js'

export const PermissionReviewContext = createContext<{
  scrollRef: RefObject<ScrollBoxHandle | null>
  reveal: () => void
  setCompactReviewActive: (active: boolean) => void
} | null>(null)
