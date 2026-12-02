import { list } from '@keystone-6/core'
import { relationship, text, timestamp } from '@keystone-6/core/fields'
import { authenticatedAccess } from '../access'
import type { Lists } from '../generated/keystone/types'
import { pathSegmentPattern } from '../lib/contracts/graph'
import { removeIllustrationFiles } from './actions/illustration-publishing'

export const Story: Lists.Story = list({
  ui: {
    label: '專題／題目',
    listView: {
      initialColumns: ['name', 'slug', 'graphs', 'illustrations', 'createdAt'],
      initialSort: { field: 'createdAt', direction: 'DESC' },
    },
  },
  access: authenticatedAccess,
  hooks: {
    beforeOperation: async ({ operation, item, context }) => {
      if (operation !== 'delete' || !item) return
      const illustrations = await context.sudo().db.Illustration.findMany({
        where: { story: { id: { equals: item.id } } },
      })
      for (const illustration of illustrations) {
        await removeIllustrationFiles(illustration)
        await context.sudo().db.Illustration.updateOne({
          where: { id: illustration.id },
          data: { publishedAt: null, publishedDirectory: '', draft: {} },
        })
      }
    },
  },
  fields: {
    name: (meta) => ({
      ...text<Lists.Story.TypeInfo>({ validation: { isRequired: true } })(meta),
      views: './lists/views/name',
    }),
    slug: text({
      validation: {
        isRequired: true,
        match: {
          regex: pathSegmentPattern,
          explanation: 'Use lowercase words separated by single hyphens',
        },
      },
      isIndexed: 'unique',
    }),
    graphs: relationship({ ref: 'Graph.story', many: true }),
    illustrations: relationship({ ref: 'Illustration.story', many: true }),
    createdAt: timestamp({ defaultValue: { kind: 'now' } }),
    updatedAt: timestamp({ db: { updatedAt: true } }),
  },
})
