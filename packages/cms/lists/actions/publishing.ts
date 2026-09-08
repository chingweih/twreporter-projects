import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { env } from '../../env'
import type { Context } from '../../generated/keystone/types'
import type { GraphSources } from '../../lib/contracts/graph'

export const getGraphPublication = async (
  context: Context,
  graphId: string,
) => {
  const sudoContext = context.sudo()

  const graph = await sudoContext.db.Graph.findOne({
    where: { id: graphId },
  })
  if (!graph?.storyId) return null

  const story = await sudoContext.db.Story.findOne({
    where: { id: graph.storyId },
  })
  if (!story) return null

  const config = graph.config
  const sources = graph.sources as GraphSources
  const relativeDirectory = `stories/${story.slug}/graphs/${graph.id}`
  const sourceFiles = sources.map(({ id, data }) => ({
    name: `source-${id}.csv`,
    contents: data,
  }))
  const [firstSourceFile] = sourceFiles
  if (sourceFiles.length === 1 && firstSourceFile) {
    sourceFiles.push({ name: 'source.csv', contents: firstSourceFile.contents })
  }

  const configFile = {
    name: 'config.json',
    contents: `${JSON.stringify(config, null, 2)}\n`,
  }

  const baseUrl = new URL(env.STORAGE_BASE_URL)
  baseUrl.pathname = `${baseUrl.pathname.replace(/\/+$/, '')}/`
  return {
    publishedHash: graph.publishedHash,
    hash: createHash('sha256')
      .update(JSON.stringify({ relativeDirectory, config, sources }))
      .digest('hex'),
    directory: resolve(env.STORAGE_PATH, relativeDirectory),
    sourceFiles,
    configFile,
    urls: {
      config: new URL(`${relativeDirectory}/${configFile.name}`, baseUrl).href,
      sources: sourceFiles.map(({ name }) => ({
        name,
        url: new URL(`${relativeDirectory}/${name}`, baseUrl).href,
      })),
    },
  }
}
