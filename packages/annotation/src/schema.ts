import { z } from 'zod'

// Page CSS pixels at the thread's viewport width.
const pointSchema = z.object({ x: z.number(), y: z.number() })
const rectSchema = pointSchema.extend({
  width: z.number().nonnegative(),
  height: z.number().nonnegative(),
})

const elementSchema = z.object({
  id: z.string().min(1),
  selector: z.string().min(1),
  label: z.string().min(1),
  rect: rectSchema,
})

export const annotationMarksSchema = z
  .object({
    elements: z.array(elementSchema).default([]),
    regions: z
      .array(z.object({ id: z.string().min(1), rect: rectSchema }))
      .default([]),
    strokes: z
      .array(
        z.object({
          id: z.string().min(1),
          width: z.number().positive().max(24).default(4),
          points: z.array(pointSchema).min(2),
        }),
      )
      .default([]),
  })
  .refine(
    ({ elements, regions, strokes }) =>
      elements.length + regions.length + strokes.length > 0,
    'At least one element, region, or stroke is required',
  )

export type AnnotationPoint = z.infer<typeof pointSchema>
export type AnnotationRect = z.infer<typeof rectSchema>
export type AnnotationElement = z.infer<typeof elementSchema>
export type AnnotationMarks = z.infer<typeof annotationMarksSchema>
