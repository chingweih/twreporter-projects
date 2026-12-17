import 'dotenv/config'
import { defineConfig } from 'prisma/config'
import { env } from './env'

export default defineConfig({
  schema: 'schema.prisma',
  migrations: {
    path: 'migrations',
  },
  datasource: {
    url: env.DATABASE_URL,
  },
})
