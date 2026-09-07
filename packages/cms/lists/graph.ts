import { mkdir, writeFile } from 'node:fs/promises'
import { action, gWithContext, list } from '@keystone-6/core'
import {
  json,
  relationship,
  text,
  timestamp,
  virtual,
} from '@keystone-6/core/fields'
import { authenticatedAccess, isAuthenticated } from '../access'
import type { Context, Lists } from '../generated/keystone/types'
import { graphSourcesSchema } from '../lib/contracts/graph'
import { normalizeCsv } from '../lib/csv'
import { getGraphPublication } from './actions/publishing'

const g = gWithContext<Context>()

export const Graph: Lists.Graph = list({
  access: authenticatedAccess,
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
  actions: {
    publish: action<Lists.Graph.TypeInfo>({
      access: isAuthenticated,
      resolve: async ({ where }, context) => {
        if (!where.id) throw new Error('Graph ID is required')
        const publication = await getGraphPublication(context, where.id)
        if (!publication) throw new Error('Graph and Story are required')

        await mkdir(publication.directory, { recursive: true })
        await Promise.all(
          publication.sourceFiles.map(({ name, contents }) =>
            writeFile(`${publication.directory}/${name}`, contents),
          ),
        )
        await writeFile(
          `${publication.directory}/${publication.configFile.name}`,
          publication.configFile.contents,
        )

        return context.sudo().db.Graph.updateOne({
          where,
          data: {
            publishedHash: publication.hash,
            publishedAt: new Date(),
          },
        })
      },
      ui: {
        icon: 'uploadCloudIcon',
        label: 'Publish',
        messages: {
          promptTitle: 'Publish graph',
          prompt: 'Publish the saved config and sources to their public URLs?',
          promptConfirmLabel: 'Publish',
          success: 'Published {itemLabel}',
          fail: 'Could not publish {itemLabel}',
        },
        itemView: {
          actionMode: async ({ context, item }) => {
            if (!item) return 'hidden'
            const publication = await getGraphPublication(context, item.id)
            if (!publication) return 'disabled'
            return publication.hash === publication.publishedHash
              ? 'disabled'
              : 'enabled'
          },
          navigation: 'refetch',
        },
      },
    }),
  },
  fieldDefaults: {
    ui: {
      itemView: {
        fieldMode: 'hidden',
      },
    },
  },
  fields: {
    name: text({
      validation: { isRequired: true },
      ui: {
        itemView: {
          fieldMode: 'edit',
        },
      },
    }),
    story: relationship({
      ref: 'Story.graphs',
      ui: {
        itemView: {
          fieldMode: 'edit',
        },
      },
    }),
    previewUrl: text({
      defaultValue: '',
      ui: {
        createView: { fieldMode: 'hidden' },
        itemView: { fieldMode: 'edit' },
        views: './lists/views/graph-preview',
      },
    }),
    schema: json({
      defaultValue: { type: 'object', properties: {} },
      ui: {
        views: './lists/views/graph-schema',
        itemView: { fieldMode: 'edit' },
      },
    }),
    publishedFiles: virtual({
      field: g.field({
        type: g.JSON,
        resolve: async (item, _args, context) =>
          (await getGraphPublication(context, item.id))?.urls ?? null,
      }),
      ui: {
        views: './lists/views/graph-published-files',
        itemView: { fieldMode: 'read', fieldPosition: 'sidebar' },
      },
    }),
    sources: json({
      defaultValue: [],
      hooks: {
        resolveInput: ({ resolvedFieldData }) =>
          resolvedFieldData === undefined
            ? undefined
            : graphSourcesSchema.parse(resolvedFieldData).map((source) => ({
                ...source,
                data: normalizeCsv(source.data),
              })),
      },
      ui: {
        views: './lists/views/graph-sources',
        itemView: { fieldMode: 'edit', fieldPosition: 'sidebar' },
      },
    }),
    config: json({
      defaultValue: {},
      ui: {
        views: './lists/views/graph-config',
        itemView: { fieldMode: 'edit', fieldPosition: 'sidebar' },
      },
    }),
    publishedHash: text({
      access: { create: () => false, update: () => false },
      ui: {
        createView: { fieldMode: 'hidden' },
        itemView: { fieldMode: 'hidden' },
        listView: { fieldMode: 'hidden' },
      },
    }),
    publishedAt: timestamp({
      access: { create: () => false, update: () => false },
      ui: {
        createView: { fieldMode: 'hidden' },
        itemView: { fieldMode: 'read' },
      },
    }),
    createdAt: timestamp({
      defaultValue: { kind: 'now' },
      ui: {
        createView: { fieldMode: 'hidden' },
        itemView: { fieldMode: 'read' },
      },
    }),
    updatedAt: timestamp({
      db: { updatedAt: true },
      ui: {
        createView: { fieldMode: 'hidden' },
        itemView: { fieldMode: 'read' },
      },
    }),
  },
})
