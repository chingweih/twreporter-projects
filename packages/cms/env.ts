import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.literal(['development', 'production']).default('development'),
  DATABASE_URL: z.url(),
  SESSION_SECRET: z.string(), // Must by 32 characters long, run `openssl rand -hex 16` to create one.
})

export const env = envSchema.parse(process.env)
