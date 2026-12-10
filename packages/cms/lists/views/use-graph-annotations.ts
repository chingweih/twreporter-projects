import { annotationMarksSchema } from '@data-reporter/annotation/schema'
import { toastQueue } from '@keystar/ui/toast'
import {
  gql,
  type OperationVariables,
  useApolloClient,
  useQuery,
} from '@keystone-6/core/admin-ui/apollo'
import { atom, useAtom } from 'jotai'
import { useState } from 'react'
import { z } from 'zod'

interface GraphAnnotationUI {
  filter: 'open' | 'resolved'
  activeThreadId: string | null
  hoveredThreadId: string | null
  areMarksVisible: boolean
  containerWidth: number
  containerHeight: number
  /** Null fits the preview to its container. */
  viewportWidth: number | null
  /** Null fits the page to the container. */
  zoom: number | null
}

const DEFAULT_UI: GraphAnnotationUI = {
  filter: 'open',
  activeThreadId: null,
  hoveredThreadId: null,
  areMarksVisible: true,
  containerWidth: 0,
  containerHeight: 0,
  viewportWidth: null,
  zoom: null,
}

const uiAtom = atom({ ...DEFAULT_UI, graphId: '' })

/** State shared by the preview and comments fields of one graph. */
export function useGraphAnnotationUI(graphId: string) {
  const [stored, setStored] = useAtom(uiAtom)
  const ui = stored.graphId === graphId ? stored : DEFAULT_UI
  const width = ui.viewportWidth ?? ui.containerWidth
  const scale = ui.zoom ?? (width ? Math.min(1, ui.containerWidth / width) : 1)
  const update = (patch: Partial<GraphAnnotationUI>) =>
    setStored((current) => ({
      ...(current.graphId === graphId ? current : DEFAULT_UI),
      ...patch,
      graphId,
    }))
  return {
    ...ui,
    width,
    scale,
    /** The page as it is shown on screen. */
    canvas: { width: width * scale, height: ui.containerHeight },
    update,
    setViewportWidth: (viewportWidth: number | null) =>
      update({ viewportWidth, zoom: null }),
  }
}

const authorSchema = z.object({ id: z.string(), name: z.string() }).nullable()
const threadSchema = z.object({
  id: z.string(),
  marks: annotationMarksSchema,
  viewportWidth: z.number(),
  resolvedAt: z.string().nullable(),
  comments: z.array(
    z.object({
      id: z.string(),
      body: z.string(),
      createdAt: z.string(),
      author: authorSchema,
    }),
  ),
})
const responseSchema = z.object({
  authenticatedItem: authorSchema,
  // A thread with unreadable marks is skipped instead of hiding every thread.
  graphAnnotations: z.array(threadSchema.nullable().catch(null)),
})

export type GraphAnnotationThread = z.infer<typeof threadSchema>

export function useGraphAnnotations(graphId: string) {
  const { data } = useQuery(
    gql`
      query GraphAnnotations($graphId: ID!) {
        authenticatedItem { id name }
        graphAnnotations(
          where: { graph: { id: { equals: $graphId } } }
          orderBy: [{ createdAt: asc }]
        ) {
          id
          marks
          viewportWidth
          resolvedAt
          comments(orderBy: [{ createdAt: asc }]) {
            id
            body
            createdAt
            author { id name }
          }
        }
      }
    `,
    {
      variables: { graphId },
      skip: !graphId,
      fetchPolicy: 'cache-and-network',
    },
  )
  const response = responseSchema.safeParse(data).data
  const threads = response?.graphAnnotations.filter((thread) => !!thread) ?? []
  return {
    currentUser: response?.authenticatedItem ?? null,
    open: threads.filter((thread) => !thread.resolvedAt),
    resolved: threads.filter((thread) => thread.resolvedAt),
  }
}

/** Regions and strokes only line up at the width they were drawn at. */
export const isReflowed = (
  { marks, viewportWidth }: GraphAnnotationThread,
  width: number,
) =>
  marks.regions.length + marks.strokes.length > 0 &&
  Math.abs(viewportWidth - width) > 24

const MUTATIONS = {
  createThread: gql`mutation ($data: GraphAnnotationCreateInput!) { saved: createGraphAnnotation(data: $data) { id } }`,
  updateThread: gql`mutation ($id: ID!, $data: GraphAnnotationUpdateInput!) { saved: updateGraphAnnotation(where: { id: $id }, data: $data) { id } }`,
  deleteThread: gql`mutation ($id: ID!) { saved: deleteGraphAnnotation(where: { id: $id }) { id } }`,
  createComment: gql`mutation ($data: GraphAnnotationCommentCreateInput!) { saved: createGraphAnnotationComment(data: $data) { id } }`,
  updateComment: gql`mutation ($id: ID!, $data: GraphAnnotationCommentUpdateInput!) { saved: updateGraphAnnotationComment(where: { id: $id }, data: $data) { id } }`,
  deleteComment: gql`mutation ($id: ID!) { saved: deleteGraphAnnotationComment(where: { id: $id }) { id } }`,
}

export function useGraphAnnotationMutation() {
  const client = useApolloClient()
  const [isPending, setIsPending] = useState(false)
  return {
    isPending,
    /** Resolves to the saved ID, or to null after showing an error toast. */
    mutate: async (
      name: keyof typeof MUTATIONS,
      variables: OperationVariables,
    ) => {
      setIsPending(true)
      try {
        const { data } = await client.mutate({
          mutation: MUTATIONS[name],
          variables,
          refetchQueries: ['GraphAnnotations'],
          awaitRefetchQueries: true,
        })
        return z.object({ saved: z.object({ id: z.string() }) }).parse(data)
          .saved.id
      } catch {
        toastQueue.critical('操作失敗，請再試一次。')
        return null
      } finally {
        setIsPending(false)
      }
    },
  }
}
