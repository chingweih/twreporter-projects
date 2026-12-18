import { text } from '@keystone-6/core/fields'

export const nameField: typeof text = (config) => (meta) => ({
  ...text(config)(meta),
  views: './lists/views/name',
})
