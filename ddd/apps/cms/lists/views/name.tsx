import { Text } from '@keystar/ui/typography'
import type { controller } from '@keystone-6/core/fields/types/text/views'
import type { CellComponent } from '@keystone-6/core/types'

export { controller, Field } from '@keystone-6/core/fields/types/text/views'

export const Cell: CellComponent<typeof controller> = ({ value }) => (
  <Text weight="bold">{value}</Text>
)
