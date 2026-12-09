import { annotationMarksSchema } from '@data-reporter/annotation/schema'
import { list } from '@keystone-6/core'
import {
  integer,
  json,
  relationship,
  text,
  timestamp,
} from '@keystone-6/core/fields'
import { authenticatedAccess, isAuthenticated } from '../access'
import type { Lists } from '../generated/keystone/types'

const addCascadeDelete = (field: string) => {
  if (!field.includes('references: [id])')) {
    throw new Error(
      `Unexpected Prisma relation format when applying onDelete Cascade: ${field}`,
    )
  }
  return field.replace(
    'references: [id])',
    'references: [id], onDelete: Cascade)',
  )
}

export const GraphAnnotation: Lists.GraphAnnotation = list({
  ui: {
    hideNavigation: true,
  },
  access: authenticatedAccess,
  hooks: {
    resolveInput: ({ operation, resolvedData, context }) => {
      if (operation === 'update' && resolvedData.resolvedAt !== undefined) {
        return {
          ...resolvedData,
          resolvedBy:
            resolvedData.resolvedAt && context.session?.itemId
              ? { connect: { id: context.session.itemId } }
              : { disconnect: true },
        }
      }
      return resolvedData
    },
    validate: ({ operation, resolvedData, addValidationError }) => {
      if (operation === 'delete') return
      if (operation === 'create' && !resolvedData.graph) {
        addValidationError('Graph is required')
      }
      if (operation === 'update' && resolvedData.graph === null) {
        addValidationError('Graph is required')
      }
      if (
        (operation === 'create' || resolvedData.marks !== undefined) &&
        !annotationMarksSchema.safeParse(resolvedData.marks).success
      ) {
        addValidationError(
          'At least one element, region, or stroke is required',
        )
      }
    },
  },
  fields: {
    graph: relationship({
      ref: 'Graph.annotations',
      access: { update: () => false },
      db: { extendPrismaSchema: addCascadeDelete },
    }),
    marks: json({
      defaultValue: { elements: [], regions: [], strokes: [] },
      hooks: {
        resolveInput: ({ resolvedFieldData }) => {
          if (resolvedFieldData === undefined) return undefined
          const parsed = annotationMarksSchema.safeParse(resolvedFieldData)
          return parsed.success ? parsed.data : resolvedFieldData
        },
      },
    }),
    viewportWidth: integer({
      validation: { isRequired: true, min: 1 },
    }),
    resolvedAt: timestamp(),
    resolvedBy: relationship({
      ref: 'User',
      access: { create: () => false, update: () => false },
    }),
    comments: relationship({
      ref: 'GraphAnnotationComment.annotation',
      many: true,
      access: { create: () => false, update: () => false },
    }),
    createdAt: timestamp({
      defaultValue: { kind: 'now' },
      access: { create: () => false, update: () => false },
    }),
    updatedAt: timestamp({ db: { updatedAt: true } }),
  },
})

export const GraphAnnotationComment: Lists.GraphAnnotationComment = list({
  ui: {
    hideNavigation: true,
  },
  access: {
    operation: {
      query: isAuthenticated,
      create: isAuthenticated,
      update: isAuthenticated,
      delete: isAuthenticated,
    },
    filter: {
      update: ({ session }) =>
        session?.itemId
          ? { author: { id: { equals: session.itemId } } }
          : false,
      delete: ({ session }) =>
        session?.itemId
          ? { author: { id: { equals: session.itemId } } }
          : false,
    },
  },
  hooks: {
    resolveInput: ({ operation, resolvedData, context }) => {
      const next = { ...resolvedData }
      if (typeof next.body === 'string') {
        next.body = next.body.trim()
      }
      if (operation === 'create' && context.session?.itemId) {
        next.author = { connect: { id: context.session.itemId } }
      }
      return next
    },
    validate: ({ operation, resolvedData, addValidationError }) => {
      if (operation === 'delete') return
      if (operation === 'create' && !resolvedData.annotation) {
        addValidationError('Annotation is required')
      }
      if (operation === 'update' && resolvedData.annotation === null) {
        addValidationError('Annotation is required')
      }
      if (
        typeof resolvedData.body === 'string' &&
        resolvedData.body.trim().length === 0
      ) {
        addValidationError('Comment body cannot be empty')
      }
    },
  },
  fields: {
    annotation: relationship({
      ref: 'GraphAnnotation.comments',
      access: { update: () => false },
      db: { extendPrismaSchema: addCascadeDelete },
    }),
    author: relationship({
      ref: 'User',
      access: { create: () => false, update: () => false },
    }),
    body: text({ validation: { isRequired: true } }),
    createdAt: timestamp({
      defaultValue: { kind: 'now' },
      access: { create: () => false, update: () => false },
    }),
    updatedAt: timestamp({ db: { updatedAt: true } }),
  },
})
