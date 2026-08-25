import type { controller } from '@keystone-6/core/fields/types/json/views'
import type { FieldProps } from '@keystone-6/core/types'
import { atom } from 'jotai'

export const configWriterAtom = atom<{
  graphId: string
  onChange: NonNullable<FieldProps<typeof controller>['onChange']>
} | null>(null)

export const sourcesWriterAtom = atom<{
  graphId: string
  onChange: NonNullable<FieldProps<typeof controller>['onChange']>
} | null>(null)
