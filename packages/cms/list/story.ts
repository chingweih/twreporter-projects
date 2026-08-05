import { list } from '@keystone-6/core'
import { allowAll } from '@keystone-6/core/access'
import { text } from '@keystone-6/core/fields'
import { Lists } from '../generated/keystone/types'

export const Story: Lists.Story = list({
  access: allowAll,
  fields: {
    name: text({ validation: { isRequired: true } }),
  },
})
