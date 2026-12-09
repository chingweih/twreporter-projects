import { action, group, gWithContext, list } from '@keystone-6/core'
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
import { writeStorageFile } from '../lib/storage'
import { getGraphPublication } from './actions/publishing'

const g = gWithContext<Context>()

export const Graph: Lists.Graph = list({
  ui: {
    label: '圖表',
  },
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

        await Promise.all(
          publication.sourceFiles.map(({ name, contents }) =>
            writeStorageFile(
              `${publication.relativeDirectory}/${name}`,
              contents,
            ),
          ),
        )
        await writeStorageFile(
          `${publication.relativeDirectory}/${publication.configFile.name}`,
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
    ...group({
      label: '基本資料',
      ui: { defaultOpen: false },
      fields: {
        name: text({
          validation: { isRequired: true },
          ui: {
            label: '圖表名（內部識別）',
            itemView: {
              fieldMode: 'edit',
            },
          },
        }),
        story: relationship({
          ref: 'Story.graphs',
          ui: {
            label: '所屬專題／題目',
            itemView: {
              fieldMode: 'edit',
            },
          },
        }),
        preset: virtual({
          field: g.field({ type: g.String, resolve: () => null }),
          ui: {
            label: '預設元件',
            views: './lists/views/graph-presets',
            createView: { fieldMode: 'hidden' },
            itemView: { fieldMode: 'read' },
            listView: { fieldMode: 'hidden' },
          },
        }),
      },
    }),
    previewUrl: text({
      defaultValue: '',
      ui: {
        label: '圖表預覽',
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
    comments: virtual({
      field: g.field({ type: g.String, resolve: () => null }),
      ui: {
        label: '留言',
        views: './lists/views/graph-annotations',
        createView: { fieldMode: 'hidden' },
        itemView: { fieldMode: 'read', fieldPosition: 'sidebar' },
        listView: { fieldMode: 'hidden' },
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
        label: '資料',
        views: './lists/views/graph-sources',
        itemView: { fieldMode: 'edit', fieldPosition: 'sidebar' },
      },
    }),
    config: json({
      defaultValue: {},
      ui: {
        label: '設定',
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
    annotations: relationship({
      ref: 'GraphAnnotation.graph',
      many: true,
      access: { create: () => false, update: () => false },
      ui: {
        createView: { fieldMode: 'hidden' },
        itemView: { fieldMode: 'hidden' },
        listView: { fieldMode: 'hidden' },
      },
    }),
    ...group({
      label: '其他資訊',
      ui: { defaultOpen: false },
      fieldDefaults: {
        ui: {
          createView: { fieldMode: 'hidden' },
          itemView: { fieldMode: 'read' },
        },
      },
      fields: {
        publishedFiles: virtual({
          field: g.field({
            type: g.JSON,
            resolve: async (item, _args, context) =>
              (await getGraphPublication(context, item.id))?.urls ?? null,
          }),
          ui: {
            views: './lists/views/graph-published-files',
          },
        }),
        publishedAt: timestamp({
          access: { create: () => false, update: () => false },
        }),
        createdAt: timestamp({
          defaultValue: { kind: 'now' },
        }),
        updatedAt: timestamp({
          db: { updatedAt: true },
        }),
      },
    }),
  },
})
