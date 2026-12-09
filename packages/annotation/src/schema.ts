import { z } from 'zod'

// Page CSS pixels at the thread's viewport width.
const pageCoordinateSchema = z.number()
const pageSizeSchema = z.number().nonnegative()

const annotationPointSchema = z.object({
  x: pageCoordinateSchema,
  y: pageCoordinateSchema,
})

const annotationRectSchema = z.object({
  x: pageCoordinateSchema,
  y: pageCoordinateSchema,
  width: pageSizeSchema,
  height: pageSizeSchema,
})

const annotationElementSchema = z.object({
  id: z.string().min(1),
  selector: z.string().min(1),
  label: z.string().min(1),
  rect: annotationRectSchema,
})

const annotationRegionSchema = z.object({
  id: z.string().min(1),
  rect: annotationRectSchema,
})

const annotationStrokeSchema = z.object({
  id: z.string().min(1),
  width: z.number().positive().max(24).default(4),
  points: z.array(annotationPointSchema).min(2),
})

export const annotationMarksSchema = z
  .object({
    elements: z.array(annotationElementSchema).default([]),
    regions: z.array(annotationRegionSchema).default([]),
    strokes: z.array(annotationStrokeSchema).default([]),
  })
  .refine(
    (marks) =>
      marks.elements.length > 0 ||
      marks.regions.length > 0 ||
      marks.strokes.length > 0,
    'At least one element, region, or stroke is required',
  )

export type AnnotationPoint = z.infer<typeof annotationPointSchema>
export type AnnotationRect = z.infer<typeof annotationRectSchema>
export type AnnotationElementMark = z.infer<typeof annotationElementSchema>
export type AnnotationRegion = z.infer<typeof annotationRegionSchema>
export type AnnotationStroke = z.infer<typeof annotationStrokeSchema>
export type AnnotationMarks = z.infer<typeof annotationMarksSchema>

export type AnnotationTool = 'select' | 'region' | 'draw' | 'erase'

export interface AnnotationThread {
  readonly id: string
  readonly marks: AnnotationMarks
  readonly viewportWidth: number
  readonly resolvedAt: string | null
}
