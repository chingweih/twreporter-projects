import { annotationMarksSchema } from '@data-reporter/annotation/schema'
import { list } from '@keystone-6/core'
import {
  integer,
  json,
  relationship,
  text,
  timestamp,
} from '@keystone-6/core/fields'
import { authenticatedAccess, type isAuthenticated } from '../access'
import type { Lists } from '../generated/keystone/types'

// The server sets these fields.
const readOnly = { omit: { create: true, update: true } }
const createOnly = { omit: { update: true } }

const cascadeDelete = {
  extendPrismaSchema: (field: string) =>
    field.replace('references: [id])', 'references: [id], onDelete: Cascade)'),
}

export const GraphAnnotation: Lists.GraphAnnotation = list({
  ui: { hideNavigation: true },
  access: authenticatedAccess,
  hooks: {
    resolveInput: ({ resolvedData, context, operation }) => {
      if (resolvedData.resolvedAt === undefined) return resolvedData
      if (resolvedData.resolvedAt && context.session) {
        return {
          ...resolvedData,
          resolvedBy: { connect: { id: context.session.itemId } },
        }
      }
      return operation === 'update'
        ? { ...resolvedData, resolvedBy: { disconnect: true } }
        : resolvedData
    },
    validate: {
      create: ({ resolvedData, addValidationError }) => {
        if (!resolvedData.graph) addValidationError('Graph is required')
      },
    },
  },
  fields: {
    graph: relationship({
      ref: 'Graph',
      db: cascadeDelete,
      graphql: createOnly,
    }),
    marks: json({
      defaultValue: { elements: [], regions: [], strokes: [] },
      hooks: {
        resolveInput: ({ resolvedFieldData }) =>
          resolvedFieldData === undefined
            ? undefined
            : annotationMarksSchema.parse(resolvedFieldData),
      },
    }),
    viewportWidth: integer({ validation: { isRequired: true, min: 1 } }),
    resolvedAt: timestamp(),
    resolvedBy: relationship({ ref: 'User', graphql: readOnly }),
    comments: relationship({
      ref: 'GraphAnnotationComment.annotation',
      many: true,
      graphql: createOnly,
      access: {
        // Connecting an existing comment here would move it out of its thread.
        create: ({ inputData: { comments } }) =>
          !comments?.connect && !comments?.set,
      },
    }),
    createdAt: timestamp({ defaultValue: { kind: 'now' }, graphql: readOnly }),
    updatedAt: timestamp({ db: { updatedAt: true }, graphql: readOnly }),
  },
})

const isAuthor = ({ session }: Parameters<typeof isAuthenticated>[0]) =>
  session ? { author: { id: { equals: session.itemId } } } : false

export const GraphAnnotationComment: Lists.GraphAnnotationComment = list({
  ui: { hideNavigation: true },
  access: {
    operation: authenticatedAccess,
    filter: { update: isAuthor, delete: isAuthor },
  },
  hooks: {
    resolveInput: {
      create: ({ resolvedData, context }) => ({
        ...resolvedData,
        author: context.session && {
          connect: { id: context.session.itemId },
        },
      }),
    },
  },
  fields: {
    annotation: relationship({
      ref: 'GraphAnnotation.comments',
      db: cascadeDelete,
      graphql: createOnly,
    }),
    author: relationship({ ref: 'User', graphql: readOnly }),
    body: text({
      validation: { isRequired: true },
      hooks: {
        resolveInput: ({ inputFieldData, resolvedFieldData }) =>
          inputFieldData?.trim() ?? resolvedFieldData,
      },
    }),
    createdAt: timestamp({ defaultValue: { kind: 'now' }, graphql: readOnly }),
    updatedAt: timestamp({ db: { updatedAt: true }, graphql: readOnly }),
  },
})
