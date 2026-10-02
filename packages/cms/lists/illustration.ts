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
import { pathSegmentPattern } from '../lib/contracts/graph'
import { illustrationViewports } from '../lib/contracts/illustration'
import { parseFigmaNodeUrl } from '../lib/figma'
import {
  getIllustrationDraftPreviews,
  getIllustrationPublication,
  publishIllustration,
  refreshIllustrationDrafts,
  removeIllustrationFiles,
} from './actions/illustration-publishing'

const g = gWithContext<Context>()

const readViewportUrls = (
  resolvedData: Partial<
    Record<(typeof illustrationViewports)[number], unknown>
  >,
  item?: Lists.Illustration.Item | null,
) =>
  Object.fromEntries(
    illustrationViewports.map((viewport) => [
      viewport,
      (resolvedData[viewport] ?? item?.[viewport] ?? '').toString().trim(),
    ]),
  ) as Record<(typeof illustrationViewports)[number], string>

const validateViewportUrls = (
  viewports: Record<(typeof illustrationViewports)[number], string>,
  addValidationError: (error: string) => void,
) => {
  if (!illustrationViewports.some((viewport) => viewports[viewport])) {
    addValidationError('At least one viewport Figma URL is required')
  }
  for (const viewport of illustrationViewports) {
    const url = viewports[viewport]
    if (!url) continue
    try {
      parseFigmaNodeUrl(url)
    } catch (error) {
      addValidationError(
        `${viewport}: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }
}

const assertUniqueSlugInStory = async ({
  context,
  storyId,
  slug,
  itemId,
  addValidationError,
}: {
  context: Context
  storyId: string
  slug: string
  itemId?: string
  addValidationError: (error: string) => void
}) => {
  const duplicates = await context.sudo().db.Illustration.findMany({
    where: {
      story: { id: { equals: storyId } },
      slug: { equals: slug },
      ...(itemId ? { id: { not: { equals: itemId } } } : {}),
    },
    take: 1,
  })
  if (duplicates.length > 0) {
    addValidationError('Slug must be unique within the story')
  }
}

export const Illustration: Lists.Illustration = list({
  ui: {
    label: '圖解',
  },
  access: authenticatedAccess,
  db: {
    extendPrismaSchema: (schema) =>
      schema.replace('@@index([storyId])', '@@unique([storyId, slug])'),
  },
  hooks: {
    validate: async ({
      operation,
      resolvedData,
      item,
      context,
      addValidationError,
    }) => {
      if (operation === 'delete') return

      const storyUpdate = resolvedData.story as
        | { connect?: { id?: string }; disconnect?: boolean }
        | null
        | undefined
      if (operation === 'create' && !storyUpdate) {
        addValidationError('Story is required')
      }
      if (
        operation === 'update' &&
        (storyUpdate === null || storyUpdate?.disconnect)
      ) {
        addValidationError('Story is required')
      }

      validateViewportUrls(
        readViewportUrls(resolvedData, item),
        addValidationError,
      )

      const storyId =
        storyUpdate?.connect?.id ??
        (storyUpdate === null || storyUpdate?.disconnect
          ? undefined
          : item?.storyId)
      const slug = resolvedData.slug?.toString() ?? item?.slug
      if (storyId && slug) {
        await assertUniqueSlugInStory({
          context,
          storyId,
          slug,
          itemId: item?.id,
          addValidationError,
        })
      }
    },
    beforeOperation: async ({ operation, item }) => {
      if (operation !== 'delete' || !item) return
      await removeIllustrationFiles(item)
    },
    afterOperation: async ({ operation, item, context }) => {
      if (operation !== 'create' || !item) return
      await refreshIllustrationDrafts(context, item.id, 'record')
    },
  },
  actions: {
    refresh: action<Lists.Illustration.TypeInfo>({
      access: isAuthenticated,
      resolve: async ({ where }, context) => {
        if (!where.id) throw new Error('Illustration ID is required')
        return refreshIllustrationDrafts(context, where.id)
      },
      ui: {
        icon: 'rotateCcwIcon',
        label: 'Refresh',
        messages: {
          promptTitle: 'Refresh draft images',
          prompt:
            'Fetch the latest PNG snapshots from Figma for the filled viewports?',
          promptConfirmLabel: 'Refresh',
          success: 'Refreshed {itemLabel}',
          fail: 'Could not refresh {itemLabel}',
        },
        itemView: {
          actionMode: 'enabled',
          navigation: 'refetch',
        },
      },
    }),
    publish: action<Lists.Illustration.TypeInfo>({
      access: isAuthenticated,
      resolve: async ({ where }, context) => {
        if (!where.id) throw new Error('Illustration ID is required')
        return publishIllustration(context, where.id)
      },
      ui: {
        icon: 'uploadCloudIcon',
        label: 'Publish',
        messages: {
          promptTitle: 'Publish illustration',
          prompt:
            'Download SVG and PNG files from Figma to their public URLs? Existing files will be overwritten.',
          promptConfirmLabel: 'Publish',
          success: 'Published {itemLabel}',
          fail: 'Could not publish {itemLabel}',
        },
        itemView: {
          actionMode: 'enabled',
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
      fields: {
        name: text({
          validation: { isRequired: true },
          ui: {
            label: '圖解名（內部識別）',
            itemView: { fieldMode: 'edit' },
          },
        }),
        slug: text({
          validation: {
            isRequired: true,
            match: {
              regex: pathSegmentPattern,
              explanation: 'Use lowercase words separated by single hyphens',
            },
          },
          ui: {
            label: '網址名稱',
            itemView: { fieldMode: 'edit' },
          },
        }),
        story: relationship({
          ref: 'Story.illustrations',
          ui: {
            label: '所屬專題／題目',
            itemView: { fieldMode: 'edit' },
          },
        }),
      },
    }),
    ...group({
      label: 'Figma viewports',
      fields: {
        hd: text({
          defaultValue: '',
          ui: {
            label: 'Figma URL（hd）',
            itemView: { fieldMode: 'edit' },
          },
        }),
        desktop: text({
          defaultValue: '',
          ui: {
            label: 'Figma URL（desktop）',
            itemView: { fieldMode: 'edit' },
          },
        }),
        tablet: text({
          defaultValue: '',
          ui: {
            label: 'Figma URL（tablet）',
            itemView: { fieldMode: 'edit' },
          },
        }),
        mobile: text({
          defaultValue: '',
          ui: {
            label: 'Figma URL（mobile）',
            itemView: { fieldMode: 'edit' },
          },
        }),
      },
    }),
    draftPreviews: virtual({
      field: g.field({
        type: g.JSON,
        resolve: async (item, _args, context) =>
          getIllustrationDraftPreviews(context, item.id),
      }),
      ui: {
        label: '暫存圖',
        views: './lists/views/illustration-drafts',
        createView: { fieldMode: 'hidden' },
        itemView: { fieldMode: 'read' },
        listView: { fieldMode: 'hidden' },
      },
    }),
    draft: json({
      defaultValue: {},
      access: { create: () => false, update: () => false },
      ui: {
        createView: { fieldMode: 'hidden' },
        itemView: { fieldMode: 'hidden' },
        listView: { fieldMode: 'hidden' },
      },
    }),
    ...group({
      label: '其他資訊',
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
              (await getIllustrationPublication(context, item.id))?.urls ??
              null,
          }),
          ui: {
            label: '已發佈檔案',
            views: './lists/views/illustration-published-files',
          },
        }),
        publishedDirectory: text({
          defaultValue: '',
          access: { create: () => false, update: () => false },
          ui: {
            createView: { fieldMode: 'hidden' },
            itemView: { fieldMode: 'hidden' },
            listView: { fieldMode: 'hidden' },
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
