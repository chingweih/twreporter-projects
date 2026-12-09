import { z } from 'zod'
import { defaultPreviewProxyOrigins } from './constants/components'

const previewProxyOriginsSchema = z
  .string()
  .optional()
  .transform((value) =>
    value
      ? value
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
      : [...defaultPreviewProxyOrigins],
  )
  .pipe(z.array(z.url()).min(1))
  .transform((urls) => urls.map((url) => new URL(url).origin))

const envSchema = z
  .object({
    NODE_ENV: z.literal(['development', 'production']).default('development'),
    DATABASE_URL: z.url(),
    SESSION_SECRET: z.string(), // Must be 32 characters long, run `openssl rand -hex 16` to create one.
    STORAGE_BUCKET: z.string().trim().min(1).optional(),
    STORAGE_PATH: z.string().min(1).default('./storage'),
    STORAGE_BASE_URL: z.url().optional(),
    FIGMA_ACCESS_TOKEN: z.string().min(1).optional(),
    PREVIEW_PROXY_ALLOWED_ORIGINS: previewProxyOriginsSchema,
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

// SAFETY: When SKIP_ENV_VALIDATION=1 during build/generate, runtime env vars
// are absent; default PREVIEW_PROXY_ALLOWED_ORIGINS keeps config evaluation safe.
export const env = (
  process.env.SKIP_ENV_VALIDATION === '1'
    ? {
        ...process.env,
        PREVIEW_PROXY_ALLOWED_ORIGINS: [...defaultPreviewProxyOrigins],
      }
    : envSchema.parse(process.env)
) as Env
