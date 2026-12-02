import { z } from 'zod'

export const jsonObjectSchema = z.record(z.string(), z.json())

export function decodeJson<T>(
  value: string,
  schema: z.ZodType<T>,
  fallback: T,
): T {
  try {
    const result = schema.safeParse(JSON.parse(value))
    return result.success ? result.data : fallback
  } catch {
    return fallback
  }
}
