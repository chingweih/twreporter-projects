import { PrismaPg } from '@prisma/adapter-pg'
// Welcome to Keystone!
//
// This file is what Keystone uses as the entry-point to your headless backend
//
// Keystone imports the default export of this file, expecting a Keystone configuration object
//   you can find out more at https://keystonejs.com/docs/apis/config

import { config } from '@keystone-6/core'

// to keep this file tidy, we define our schema in a different file
import { lists } from './schema.ts'

// authentication is configured separately here too, but you might move this elsewhere
// when you write your list-level access control functions, as they typically rely on session data
import { withAuth, session } from './auth.ts'

export default withAuth(
  config({
    db: {
      provider: 'postgresql',
      prismaClientOptions: () => ({
        adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
      }),
      onConnect: async (context) => {
        // this creates an initial user if none exist so you can log in for development
        // WARNING: do not use this in production
        if (process.env.NODE_ENV === 'production') return

        const sudoContext = context.sudo()
        if ((await sudoContext.db.User.count()) !== 0) return

        const password = Math.random().toString(36).slice(-8)
        await sudoContext.db.User.createOne({
          data: { name: 'admin', email: 'admin@example.com', password },
        })
        console.log(`Created initial user: admin@example.com / ${password}`)
      },
    },

    lists,
    session,
  }),
)
