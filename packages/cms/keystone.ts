import { annotationMarksSchema } from '@data-reporter/annotation/schema'
import { config, gWithContext } from '@keystone-6/core'
import { PrismaPg } from '@prisma/adapter-pg'
import express from 'express'
import type { NextConfig } from 'next'
import { session, withAuth } from './auth.ts'
import { env } from './env.ts'
import type { Context, TypeInfo } from './generated/keystone/types'
import { registerPreviewProxy } from './lib/preview-proxy'
import {
  draftCacheControl,
  storageBucket,
  storageMaxAgeSeconds,
} from './lib/storage'
import { illustrationDraftFile } from './lists/actions/illustration-publishing.ts'
import { lists } from './schema.ts'

const g = gWithContext<Context>()

const extendGraphqlSchema = g.extend((base) => ({
  query: {
    previewProxyAllowedOrigins: g.field({
      type: g.nonNull(g.list(g.nonNull(g.String))),
      resolve: (_source, _args, context) =>
        context.session ? [...env.PREVIEW_PROXY_ALLOWED_ORIGINS] : [],
    }),
  },
  mutation: {
    createGraphAnnotationThread: g.field({
      type: base.object('GraphAnnotation'),
      args: {
        graphId: g.arg({ type: g.nonNull(g.ID) }),
        marks: g.arg({ type: g.nonNull(g.JSON) }),
        viewportWidth: g.arg({ type: g.nonNull(g.Int) }),
        body: g.arg({ type: g.nonNull(g.String) }),
      },
      resolve: async (
        _source,
        { graphId, marks, viewportWidth, body },
        context,
      ) => {
        if (!context.session?.itemId) {
          throw new Error('Authentication required')
        }
        const trimmedBody = body.trim()
        if (!trimmedBody) throw new Error('Comment body cannot be empty')
        if (viewportWidth < 1) throw new Error('Viewport width must be >= 1')
        const parsedMarks = annotationMarksSchema.parse(marks)
        return context.prisma.graphAnnotation.create({
          data: {
            graph: { connect: { id: graphId } },
            marks: parsedMarks,
            viewportWidth,
            comments: {
              create: {
                body: trimmedBody,
                author: { connect: { id: context.session.itemId } },
              },
            },
          },
        })
      },
    }),
  },
}))

export default withAuth(
  config<TypeInfo>({
    ui: {
      getAdditionalFiles: async () => [
        {
          mode: 'write',
          outputPath: 'next.config.js',
          src: `module.exports = ${JSON.stringify({
            bundlePagesRouterDependencies: true,
            typescript: { ignoreBuildErrors: true },
            transpilePackages: ['../../admin', '@data-reporter/annotation'],
            reactCompiler: true,
          } satisfies NextConfig)}`,
        },
      ],
    },
    db: {
      provider: 'postgresql',
      prismaClientOptions: () => ({
        adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
      }),
      onConnect: async (context) => {
        // this creates an initial user if none exist so you can log in for development
        // WARNING: do not use this in production
        // TODO: Implement proper solution to add initial user in production.
        // if (env.NODE_ENV === 'production') return

        const sudoContext = context.sudo()
        if ((await sudoContext.db.User.count()) !== 0) return

        const password = '12345678'
        await sudoContext.db.User.createOne({
          data: { name: 'admin', email: 'admin@example.com', password },
        })
        console.log(`Created initial user: admin@example.com / ${password}`)
      },
    },

    graphql: {
      extendGraphqlSchema,
      bodyParser: { limit: '10mb' },
      apolloConfig: {
        introspection: true,
      },
      playground: true,
    },
    lists,
    server: {
      extendExpressApp: (app, context) => {
        registerPreviewProxy(app, context)

        app.get('/illustration-drafts/:id/:file', async (req, res, next) => {
          const requestContext = await context.withRequest(req, res)
          if (res.destroyed) return
          if (!requestContext.session) {
            res.status(401).end()
            return
          }
          const file = String(req.params.file)
          const viewport = file.endsWith('.png')
            ? file.slice(0, -'.png'.length)
            : ''
          const name = illustrationDraftFile(String(req.params.id), viewport)
          if (!name) {
            res.status(404).end()
            return
          }
          const onError = (error?: Error) => {
            if (!error || res.destroyed) return
            if (!res.headersSent) {
              res.removeHeader('Cache-Control')
              res.removeHeader('Content-Type')
              res.removeHeader('Content-Length')
              if (
                'code' in error &&
                (error.code === 404 || error.code === 'ENOENT')
              ) {
                res.status(404).end()
                return
              }
            }
            next(error)
          }

          if (!storageBucket) {
            res.sendFile(
              name,
              {
                root: env.STORAGE_PATH,
                lastModified: false,
                headers: { 'Cache-Control': draftCacheControl },
              },
              onError,
            )
            return
          }

          const image = storageBucket.file(name).createReadStream()
          res.once('close', () => image.destroy())
          image.once('error', onError)
          res.set('Cache-Control', draftCacheControl).type('png')
          image.pipe(res)
        })
        if (!storageBucket) {
          app.use(
            '/storage',
            express.static(env.STORAGE_PATH, {
              index: false,
              redirect: false,
              lastModified: false,
              maxAge: storageMaxAgeSeconds * 1000,
              setHeaders: (res) => {
                res.setHeader('Access-Control-Allow-Origin', '*')
              },
            }),
          )
        }
      },
    },
    session,
  }),
)
