import {
  type AnnotationMarks,
  annotationMarksSchema,
} from '@data-reporter/annotation/schema'
import { gql, useMutation, useQuery } from '@keystone-6/core/admin-ui/apollo'
import { atom, useAtom } from 'jotai'
import { z } from 'zod'

interface GraphAnnotationUIState {
  readonly filter: 'open' | 'resolved'
  readonly activeThreadId: string | null
  readonly hoveredThreadId: string | null
  readonly viewportWidth: number
  readonly viewportOverride: number | undefined
}

const DEFAULT_UI_STATE: GraphAnnotationUIState = {
  filter: 'open',
  activeThreadId: null,
  hoveredThreadId: null,
  viewportWidth: 0,
  viewportOverride: undefined,
}

// Shared by the preview and comments fields of the same graph item.
const annotationUiStateAtom = atom<
  (GraphAnnotationUIState & { readonly graphId: string }) | null
>(null)

export function useGraphAnnotationUIState(graphId: string) {
  const [stored, setStored] = useAtom(annotationUiStateAtom)
  const state = stored?.graphId === graphId ? stored : DEFAULT_UI_STATE
  const update = (patch: Partial<GraphAnnotationUIState>) =>
    setStored((current) => ({
      ...(current?.graphId === graphId ? current : DEFAULT_UI_STATE),
      ...patch,
      graphId,
    }))

  return {
    filter: state.filter,
    activeThreadId: state.activeThreadId,
    hoveredThreadId: state.hoveredThreadId,
    viewportWidth: state.viewportWidth,
    viewportOverride: state.viewportOverride,
    setFilter: (filter: GraphAnnotationUIState['filter']) => update({ filter }),
    setActiveThreadId: (activeThreadId: string | null) =>
      update({ activeThreadId }),
    setHoveredThreadId: (hoveredThreadId: string | null) =>
      update({ hoveredThreadId }),
    setViewportWidth: (viewportWidth: number) => update({ viewportWidth }),
    setViewportOverride: (viewportOverride: number | undefined) =>
      update({ viewportOverride }),
  }
}

const GET_GRAPH_ANNOTATIONS = gql`
  query GetGraphAnnotations($graphId: ID!) {
    authenticatedItem {
      id
      name
    }
    previewProxyAllowedOrigins
    graphAnnotations(
      where: { graph: { id: { equals: $graphId } } }
      orderBy: [{ createdAt: asc }]
    ) {
      id
      marks
      viewportWidth
      resolvedAt
      createdAt
      comments(orderBy: [{ createdAt: asc }]) {
        id
        body
        createdAt
        updatedAt
        author {
          id
          name
        }
      }
    }
  }
`

const CREATE_GRAPH_ANNOTATION_THREAD = gql`
  mutation CreateGraphAnnotationThread(
    $graphId: ID!
    $marks: JSON!
    $viewportWidth: Int!
    $body: String!
  ) {
    createGraphAnnotationThread(
      graphId: $graphId
      marks: $marks
      viewportWidth: $viewportWidth
      body: $body
    ) {
      id
    }
  }
`

const CREATE_ANNOTATION_COMMENT = gql`
  mutation CreateGraphAnnotationComment($annotationId: ID!, $body: String!) {
    createGraphAnnotationComment(
      data: {
        annotation: { connect: { id: $annotationId } }
        body: $body
      }
    ) {
      id
    }
  }
`

const UPDATE_ANNOTATION_COMMENT = gql`
  mutation UpdateGraphAnnotationComment($id: ID!, $body: String!) {
    updateGraphAnnotationComment(where: { id: $id }, data: { body: $body }) {
      id
    }
  }
`

const DELETE_ANNOTATION_COMMENT = gql`
  mutation DeleteGraphAnnotationComment($id: ID!) {
    deleteGraphAnnotationComment(where: { id: $id }) {
      id
    }
  }
`

const UPDATE_GRAPH_ANNOTATION = gql`
  mutation UpdateGraphAnnotation($id: ID!, $resolvedAt: DateTime) {
    updateGraphAnnotation(
      where: { id: $id }
      data: { resolvedAt: $resolvedAt }
    ) {
      id
    }
  }
`

const DELETE_GRAPH_ANNOTATION = gql`
  mutation DeleteGraphAnnotation($id: ID!) {
    deleteGraphAnnotation(where: { id: $id }) {
      id
    }
  }
`

const authorSchema = z.object({ id: z.string(), name: z.string() }).nullable()

const commentSchema = z.object({
  id: z.string(),
  body: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  author: authorSchema,
})

const threadSchema = z.object({
  id: z.string(),
  marks: annotationMarksSchema,
  viewportWidth: z.number(),
  resolvedAt: z.string().nullable(),
  createdAt: z.string(),
  comments: z.array(commentSchema),
})

const queryResponseSchema = z.object({
  authenticatedItem: authorSchema,
  previewProxyAllowedOrigins: z.array(z.string()),
  // A thread with unreadable marks is skipped instead of hiding every thread.
  graphAnnotations: z.array(threadSchema.nullable().catch(null)),
})

const createdThreadSchema = z.object({
  createGraphAnnotationThread: z.object({ id: z.string() }),
})

export type GraphAnnotationThread = z.infer<typeof threadSchema>
export type GraphAnnotationComment = z.infer<typeof commentSchema>

const refetchAfterMutation = {
  refetchQueries: ['GetGraphAnnotations'],
  awaitRefetchQueries: true,
}

export function useGraphAnnotations(graphId: string) {
  const { data } = useQuery(GET_GRAPH_ANNOTATIONS, {
    variables: { graphId },
    skip: !graphId,
    fetchPolicy: 'cache-and-network',
  })
  const [createThread] = useMutation(
    CREATE_GRAPH_ANNOTATION_THREAD,
    refetchAfterMutation,
  )
  const [createComment] = useMutation(
    CREATE_ANNOTATION_COMMENT,
    refetchAfterMutation,
  )
  const [updateComment] = useMutation(
    UPDATE_ANNOTATION_COMMENT,
    refetchAfterMutation,
  )
  const [deleteComment] = useMutation(
    DELETE_ANNOTATION_COMMENT,
    refetchAfterMutation,
  )
  const [updateAnnotation] = useMutation(
    UPDATE_GRAPH_ANNOTATION,
    refetchAfterMutation,
  )
  const [deleteAnnotation] = useMutation(
    DELETE_GRAPH_ANNOTATION,
    refetchAfterMutation,
  )

  const parsed = queryResponseSchema.safeParse(data)
  const response = parsed.success ? parsed.data : null
  const threads =
    response?.graphAnnotations.filter((thread) => thread !== null) ?? []

  return {
    enabled: Boolean(graphId),
    openThreads: threads.filter((thread) => !thread.resolvedAt),
    resolvedThreads: threads.filter((thread) => Boolean(thread.resolvedAt)),
    currentUser: response?.authenticatedItem ?? null,
    allowedProxyOrigins: response?.previewProxyAllowedOrigins,
    onCreateAnnotation: async (variables: {
      marks: AnnotationMarks
      viewportWidth: number
      body: string
    }) => {
      const result = await createThread({
        variables: { graphId, ...variables },
      })
      const created = createdThreadSchema.safeParse(result.data)
      return created.success
        ? created.data.createGraphAnnotationThread.id
        : null
    },
    onReply: async (annotationId: string, body: string) => {
      await createComment({ variables: { annotationId, body } })
    },
    onEditComment: async (id: string, body: string) => {
      await updateComment({ variables: { id, body } })
    },
    onDeleteComment: async (id: string) => {
      await deleteComment({ variables: { id } })
    },
    onToggleResolve: async (id: string, resolved: boolean) => {
      await updateAnnotation({
        variables: {
          id,
          resolvedAt: resolved ? new Date().toISOString() : null,
        },
      })
    },
    onDeleteAnnotation: async (id: string) => {
      await deleteAnnotation({ variables: { id } })
    },
  }
}
