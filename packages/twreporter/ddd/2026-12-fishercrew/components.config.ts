import type { ComponentConfig } from '@lab-reporter/ddd-shared/vite-config'
import { scrollLettersConfigSchema } from './src/lib/components/scroll-letters/types.ts'

export const components: Record<string, ComponentConfig> = {
  ['scroll-letters']: {
    entry: 'src/wc/scroll-letters.ts',
    outputDirectory: 'components/scroll-letters',
    version: 1,
    configSchema: scrollLettersConfigSchema,
  },
}
