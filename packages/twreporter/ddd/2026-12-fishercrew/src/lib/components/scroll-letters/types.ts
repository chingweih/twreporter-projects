import { z } from 'zod'
import { createShellConfigSchema } from '@lab-reporter/ddd-shared/components/shared/types.ts'
import defaultConfig from '../../../../public/scroll-letters.json' with { type: 'json' }

export const scrollLettersConfigSchema = createShellConfigSchema(defaultConfig)

export type ScrollLettersConfig = z.infer<typeof scrollLettersConfigSchema>
