import { list } from '@keystone-6/core'
import { allowAll } from '@keystone-6/core/access'
import { json, relationship, text, timestamp } from '@keystone-6/core/fields'
import type { Lists } from '../generated/keystone/types'

export const Graph: Lists.Graph = list({
  access: allowAll,
  hooks: {
    validate: ({ operation, resolvedData, addValidationError }) => {
      if (operation === 'create' && !resolvedData.story) {
        addValidationError('Story is required')
      }
      if (operation === 'update' && resolvedData.story === null) {
        addValidationError('Story is required')
      }
    },
  },
  fields: {
    name: text({ validation: { isRequired: true } }),
    story: relationship({
      ref: 'Story.graphs',
    }),
    schema: json({
      defaultValue: { type: 'object', properties: {} },
      ui: { views: './lists/views/graph-schema' },
    }),
    config: json({
      defaultValue: {},
      ui: { views: './lists/views/graph-config' },
    }),
    sources: json({
      defaultValue: [],
      ui: { views: './lists/views/graph-sources' },
    }),
    createdAt: timestamp({ defaultValue: { kind: 'now' } }),
    updatedAt: timestamp({ db: { updatedAt: true } }),
  },
})
