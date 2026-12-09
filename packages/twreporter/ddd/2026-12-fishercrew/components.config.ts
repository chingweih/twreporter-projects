import type { ComponentConfig } from '@lab-reporter/ddd-shared/vite-config'
import { scrollFullLetterConfigSchema } from './src/lib/components/scroll-full-letter/types.ts'
import { scrollLettersConfigSchema } from './src/lib/components/scroll-letters/types.ts'

export const components: Record<string, ComponentConfig> = {
  ['scroll-full-letter']: {
    entry: 'src/wc/scroll-full-letter.ts',
    outputDirectory: 'components/scroll-full-letter',
    version: 1,
    configSchema: scrollFullLetterConfigSchema,
  },
  ['scroll-letters']: {
    entry: 'src/wc/scroll-letters.ts',
    outputDirectory: 'components/scroll-letters',
    version: 1,
    configSchema: scrollLettersConfigSchema,
  },
}
