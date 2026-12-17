import { z } from 'zod'

export function configJsonSchema(schema: z.ZodType) {
  return z.toJSONSchema(schema, { target: 'draft-07' })
}
