import type { ComponentConfig } from './config/vite.ts'
import { barChartConfigSchema } from './src/components/bar-chart/types.ts'
import { downloadAllGraphicsConfig } from './src/web-components/download-all-graphics/types.ts'
import { fullScreenWrapperConfigSchema } from './src/components/full-screen-wrapper/types.ts'
import { karaokeConfig } from './src/components/karaoke/types.ts'
import { tableConfigSchema } from './src/components/table/types.ts'

export const components = {
  'bar-chart': {
    entry: 'src/web-components/bar-chart/index.ts',
    outputDirectory: 'components/bar-chart',
    configSchema: barChartConfigSchema,
  },
  table: {
    entry: 'src/web-components/table/index.ts',
    outputDirectory: 'components/table',
    configSchema: tableConfigSchema,
  },
  'full-screen-wrapper': {
    entry: 'src/web-components/full-screen-wrapper/index.ts',
    outputDirectory: 'components/full-screen-wrapper',
    configSchema: fullScreenWrapperConfigSchema,
  },
  'download-all-graphics': {
    entry: 'src/web-components/download-all-graphics/index.ts',
    outputDirectory: 'components/download-all-graphics',
    ...downloadAllGraphicsConfig,
  },
  karaoke: {
    entry: 'src/web-components/karaoke/index.ts',
    outputDirectory: 'components/karaoke',
    ...karaokeConfig,
  },
} satisfies Record<string, ComponentConfig>
