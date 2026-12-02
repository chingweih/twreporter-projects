import { z } from 'zod'

const envSchema = z
  .object({
    NODE_ENV: z.literal(['development', 'production']).default('development'),
    DATABASE_URL: z.url(),
    SESSION_SECRET: z.string(), // Must be 32 characters long, run `openssl rand -hex 16` to create one.
    STORAGE_BUCKET: z.string().trim().min(1).optional(),
    STORAGE_PATH: z.string().min(1).default('./storage'),
    STORAGE_BASE_URL: z.url().optional(),
    FIGMA_ACCESS_TOKEN: z.string().min(1).optional(),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.STORAGE_BUCKET, {
    path: ['STORAGE_BUCKET'],
    message: 'STORAGE_BUCKET is required in production',
  })
  .refine((env) => !env.STORAGE_BUCKET || env.STORAGE_BASE_URL, {
    path: ['STORAGE_BASE_URL'],
    message: 'STORAGE_BASE_URL is required when STORAGE_BUCKET is set',
  })
  .transform((env) => ({
    ...env,
    STORAGE_BASE_URL: env.STORAGE_BASE_URL ?? 'http://localhost:3000/storage',
  }))

type Env = z.infer<typeof envSchema>

export const env = (
  process.env.SKIP_ENV_VALIDATION === '1'
    ? process.env
    : envSchema.parse(process.env)
) as Env
